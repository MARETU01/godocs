"""Build and verify GoDocs release archives using standard libraries."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import socket
import stat
import struct
import subprocess
import tarfile
import tempfile
import time
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
TARGETS = tuple((system, arch) for system in ("windows", "linux", "darwin") for arch in ("amd64", "arm64"))
FILES = (
    "config/config.yaml",
    "README.md",
    "README.zh-CN.md",
    "LICENSE",
    "LICENSES.md",
    "THIRD-PARTY-NOTICES.txt",
    "go-dependencies.txt",
    "frontend.cdx.json",
)
VERSION = re.compile(r"v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*))?")


def validate_version(value):
    match = VERSION.fullmatch(value)
    if not match or len(value) > 128:
        raise ValueError("Use a v-prefixed SemVer without build metadata")
    if any(item.isdigit() and item.startswith("0") and len(item) > 1 for item in (match[4] or "").split(".")):
        raise ValueError("Numeric prerelease identifiers cannot have leading zeros")
    return value


def names(version, system, arch):
    validate_version(version)
    if (system, arch) not in TARGETS:
        raise ValueError("Unsupported release target")
    prefix = f"godocs-{version}-{system}-{arch}"
    return prefix, prefix + (".zip" if system == "windows" else ".tar.gz"), "godocs.exe" if system == "windows" else "godocs"


def verify_binary(data, system, arch):
    if system == "linux":
        okay = data[:6] == b"\x7fELF\x02\x01" and struct.unpack_from("<H", data, 18)[0] == {"amd64": 62, "arm64": 183}[arch]
    elif system == "darwin":
        okay = data[:4] == b"\xcf\xfa\xed\xfe" and struct.unpack_from("<I", data, 4)[0] == {"amd64": 0x1000007, "arm64": 0x100000C}[arch]
    else:
        pe = struct.unpack_from("<I", data, 60)[0]
        okay = data[:2] == b"MZ" and data[pe:pe+4] == b"PE\0\0" and struct.unpack_from("<H", data, pe+4)[0] == {"amd64": 0x8664, "arm64": 0xAA64}[arch]
    if not okay:
        raise ValueError(f"Archive contains a different executable format or target than {system}/{arch}")


def verify_archive(directory, version, system, arch, destination=None):
    prefix, archive_name, binary = names(version, system, arch)
    path = Path(directory) / archive_name
    expected = {prefix + "/" + name for name in (*FILES, binary)}
    if system == "windows":
        with zipfile.ZipFile(path) as archive:
            entries = archive.infolist()
            if {entry.filename for entry in entries} != expected or len(entries) != len(expected):
                raise ValueError(f"Unexpected ZIP members in {archive_name}")
            if any(not stat.S_ISREG(entry.external_attr >> 16) for entry in entries):
                raise ValueError(f"Non-file ZIP entry in {archive_name}")
            if archive.testzip() is not None:
                raise ValueError(f"Corrupt ZIP in {archive_name}")
            verify_binary(archive.read(prefix + "/" + binary), system, arch)
            if destination is not None:
                archive.extractall(destination)
    else:
        with tarfile.open(path, "r:gz") as archive:
            entries = archive.getmembers()
            if {entry.name for entry in entries} != expected or len(entries) != len(expected):
                raise ValueError(f"Unexpected tar members in {archive_name}")
            if any(not entry.isfile() or entry.mode != (0o755 if entry.name.endswith("/" + binary) else 0o644) for entry in entries):
                raise ValueError(f"Unexpected archive permissions in {archive_name}")
            with archive.extractfile(prefix + "/" + binary) as executable:
                verify_binary(executable.read(), system, arch)
            if destination is not None:
                archive.extractall(destination, filter="data")
    return path


def package(args):
    prefix, archive_name, binary = names(args.version, args.system, args.arch)
    if args.binary.name != binary:
        raise ValueError(f"Expected binary named {binary}")
    files = {
        binary: args.binary,
        "config/config.yaml": ROOT / "config/config.yaml",
        "README.md": ROOT / "deploy/archive/README.md",
        "README.zh-CN.md": ROOT / "deploy/archive/README.zh-CN.md",
        "LICENSE": ROOT / "LICENSE",
        "LICENSES.md": ROOT / "docs/LICENSES.md",
        "THIRD-PARTY-NOTICES.txt": args.notices,
        "frontend.cdx.json": args.sbom,
    }
    with args.sbom.open(encoding="utf-8") as stream:
        if json.load(stream).get("bomFormat") != "CycloneDX":
            raise ValueError("Expected CycloneDX frontend SBOM")
    if not args.notices.stat().st_size:
        raise ValueError("Expected third-party license texts and notices")
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.output) as temporary:
        stage = Path(temporary)
        inventory = stage / "go-dependencies.txt"
        with inventory.open("wb") as stream:
            subprocess.run([os.environ.get("GODOCS_GO", "go"), "version", "-m", str(args.binary)], check=True, stdout=stream)
        files["go-dependencies.txt"] = inventory
        target = stage / archive_name
        if args.system == "windows":
            with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
                for name, source in files.items():
                    entry = zipfile.ZipInfo(prefix + "/" + name)
                    entry.create_system = 3
                    entry.external_attr = (stat.S_IFREG | 0o644) << 16
                    entry.compress_type = zipfile.ZIP_DEFLATED
                    archive.writestr(entry, source.read_bytes())
        else:
            with tarfile.open(target, "w:gz") as archive:
                for name, source in files.items():
                    info = archive.gettarinfo(source, prefix + "/" + name)
                    info.mode = 0o755 if name == binary else 0o644
                    info.uid = info.gid = info.mtime = 0
                    info.uname = info.gname = ""
                    with source.open("rb") as stream:
                        archive.addfile(info, stream)
        verify_archive(stage, args.version, args.system, args.arch)
        target.replace(args.output / archive_name)


def sums(args, create):
    lines = []
    expected = set()
    for system, arch in TARGETS:
        path = verify_archive(args.directory,args.version,system,arch)
        expected.add(path.name)
        with path.open("rb") as stream:
            lines.append(hashlib.file_digest(stream, "sha256").hexdigest() + "  " + path.name)
    checksum = args.directory / "SHA256SUMS"
    observed = {item.name for item in args.directory.iterdir()}
    if observed - {"SHA256SUMS"} != expected:
        raise ValueError("The release directory contains unexpected files")
    value = ("\n".join(sorted(lines)) + "\n").encode("ascii")
    if create:
        checksum.write_bytes(value)
    if checksum.read_bytes() != value:
        raise ValueError("Archive checksum mismatch")
    print("Verified six release archives and SHA256SUMS")


def smoke(args):
    prefix, _, binary = names(args.version,args.system,args.arch)
    with tempfile.TemporaryDirectory() as temporary:
        verify_archive(args.directory,args.version,args.system,args.arch,temporary)
        cwd = Path(temporary) / prefix
        sbom = json.loads((cwd / "frontend.cdx.json").read_text(encoding="utf-8"))
        versions = {component["name"]: component.get("version") for component in sbom["components"]}
        pandoc = versions["pandoc-wasm"]
        office = versions["LibreOffice WASM"]
        with socket.socket() as listener:
            listener.bind(("127.0.0.1",0))
            port = listener.getsockname()[1]
        env = {key: value for key,value in os.environ.items() if not key.upper().startswith("GODOCS_")}
        env["GODOCS_PORT"] = str(port)
        with subprocess.Popen([str(cwd / binary)],cwd=cwd,env=env) as app:
            try:
                endpoint = f"http://127.0.0.1:{port}"
                opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
                for _ in range(120):
                    if app.poll() is not None:
                        raise RuntimeError("Packaged application exited")
                    try:
                        with opener.open(endpoint + "/api/v1/health",timeout=1) as response:
                            if json.load(response) != {"status":"ok"}:
                                raise ValueError("Unexpected health response")
                        with opener.open(endpoint,timeout=1) as response:
                            if b"<title>GoDocs</title>" not in response.read():
                                raise ValueError("Missing embedded GoDocs frontend")
                        for asset, compressed in (
                            (f"/assets/pandoc-wasm-{pandoc}.wasm", False),
                            (f"/assets/libreoffice-wasm-{office}/bin/soffice.wasm", True),
                        ):
                            request = urllib.request.Request(endpoint + asset, method="HEAD")
                            with opener.open(request, timeout=1) as response:
                                if (response.headers.get("Content-Type") != "application/wasm"
                                        or int(response.headers.get("Content-Length", "0")) <= 0
                                        or compressed and response.headers.get("Content-Encoding") != "gzip"):
                                    raise ValueError(f"Missing embedded browser engine {asset}")
                        print(f"Ran unpacked {args.system}/{args.arch} release")
                        return
                    except OSError:
                        time.sleep(0.25)
                raise RuntimeError("Packaged application did not start")
            finally:
                app.terminate()
                try:
                    app.wait(15)
                except subprocess.TimeoutExpired:
                    app.kill()
                    app.wait()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for command in ("validate", "package", "checksums", "verify", "smoke"):
        sub = commands.add_parser(command)
        sub.add_argument("version",type=validate_version)
        if command in {"package","smoke"}:
            sub.add_argument("system")
            sub.add_argument("arch")
        if command == "package":
            sub.add_argument("binary",type=Path)
            sub.add_argument("sbom",type=Path)
            sub.add_argument("notices",type=Path)
            sub.add_argument("output",type=Path)
        if command in {"checksums","verify","smoke"}:
            sub.add_argument("directory",type=Path)
    args = parser.parse_args()
    if args.command == "package":
        package(args)
    elif args.command in {"checksums","verify"}:
        sums(args,args.command == "checksums")
    elif args.command == "smoke":
        smoke(args)


if __name__ == "__main__":
    main()
