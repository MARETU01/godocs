"""Validate version tags and package GoDocs executables and Compose deployments."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tarfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = re.compile(r"v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*))?")
IMAGE = re.compile(r"docker\.io/[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9._-]*:(v[0-9A-Za-z.-]+)")
SYSTEMS = ("windows", "linux", "darwin")
ARCHITECTURES = ("amd64", "arm64")


def validate_version(value):
    match = VERSION.fullmatch(value)
    if not match or len(value) > 128:
        raise ValueError("Use a v-prefixed SemVer without build metadata")
    if any(item.isdigit() and item.startswith("0") and len(item) > 1 for item in (match[4] or "").split(".")):
        raise ValueError("Numeric prerelease identifiers cannot have leading zeros")
    return value


def package_stack(version, image, output):
    match = IMAGE.fullmatch(image)
    if not match or match[1] != version:
        raise ValueError("Expected a Docker Hub image with the requested version tag")
    compose = (ROOT / "compose.yaml").read_text(encoding="utf-8")
    source = "    build:\n      context: .\n    image: ${GODOCS_IMAGE:-godocs-local:dev}"
    if compose.count(source) != 1:
        raise ValueError("The packager could not locate the source build entry")
    compose = compose.replace(source, "    image: ${GODOCS_IMAGE:-" + image + "}\n    pull_policy: always")
    files = {
        "compose.yaml": compose.encode(),
        ".env.example": (ROOT / ".env.example").read_bytes(),
        "compose.config.yaml": (ROOT / "compose.config.yaml").read_bytes(),
        "config/config.yaml": (ROOT / "config/config.yaml").read_bytes(),
        "LICENSE": (ROOT / "LICENSE").read_bytes(),
        "LICENSES.md": (ROOT / "docs/LICENSES.md").read_bytes(),
        "LICENSES.zh-CN.md": (ROOT / "docs/LICENSES.zh-CN.md").read_bytes(),
        "README.md": (
            "# GoDocs\n\nRun `docker compose up -d --wait` and open <http://localhost:9816>.\n\n"
            "See the [deployment guide](https://github.com/MARETU01/godocs/blob/"
            + version + "/docs/DOCKER.md) and [简体中文](https://github.com/MARETU01/godocs/blob/"
            + version + "/docs/DOCKER.zh-CN.md).\n"
        ).encode(),
    }
    output.mkdir(parents=True, exist_ok=True)
    target = output / f"godocs-{version}-compose.zip"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    with zipfile.ZipFile(target) as archive:
        if archive.testzip() is not None or set(archive.namelist()) != files.keys():
            raise ValueError("Invalid Compose distribution archive")
    print(target)


def native_filename(version, system, architecture):
    suffix = ".zip" if system == "windows" else ".tar.gz"
    return f"godocs-{version}-{system}-{architecture}{suffix}"


def package_native(version, system, architecture, binary, notices, output):
    info = json.loads(subprocess.check_output(["go", "version", "-m", "-json", str(binary)]))
    settings = {item["Key"]: item["Value"] for item in info["Settings"]}
    expected = {"GOOS": system, "GOARCH": architecture, "CGO_ENABLED": "0", "-tags": "embedweb"}
    if info["Path"] != "github.com/MARETU01/godocs/cmd" or any(settings.get(k) != v for k, v in expected.items()):
        raise ValueError("The executable does not match the requested embedded release target")

    executable = "godocs.exe" if system == "windows" else "godocs"
    directory = f"godocs-{version}-{system}-{architecture}"
    files = {
        executable: binary,
        "config/config.yaml": ROOT / "config/config.yaml",
        "LICENSE": ROOT / "LICENSE",
        "LICENSES.md": ROOT / "docs/LICENSES.md",
        "LICENSES.zh-CN.md": ROOT / "docs/LICENSES.zh-CN.md",
        "licenses/go-notices.txt": notices / "go-notices.txt",
        "licenses/npm-notices.txt": notices / "npm-notices.txt",
    }
    for path in files.values():
        if not path.is_file() or not path.stat().st_size:
            raise ValueError(f"Missing or empty release input: {path}")

    output.mkdir(parents=True, exist_ok=True)
    target = output / native_filename(version, system, architecture)
    members = {f"{directory}/{name}" for name in files}
    if system == "windows":
        with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for name, path in files.items():
                archive.write(path, f"{directory}/{name}")
        with zipfile.ZipFile(target) as archive:
            if set(archive.namelist()) != members or archive.testzip() is not None:
                raise ValueError("Invalid native ZIP archive")
    else:
        with tarfile.open(target, "w:gz", compresslevel=6) as archive:
            for name, path in files.items():
                entry = tarfile.TarInfo(f"{directory}/{name}")
                entry.size = path.stat().st_size
                entry.mode = 0o755 if name == executable else 0o644
                with path.open("rb") as contents:
                    archive.addfile(entry, contents)
        with tarfile.open(target, "r:gz") as archive:
            if set(archive.getnames()) != members or archive.getmember(f"{directory}/{executable}").mode != 0o755:
                raise ValueError("Invalid native tar archive")
    print(target)


def write_checksums(version, output):
    expected = {f"godocs-{version}-compose.zip"}
    expected.update(native_filename(version, system, arch) for system in SYSTEMS for arch in ARCHITECTURES)
    actual = {path.name for path in output.iterdir() if path.is_file() and path.name.endswith((".zip", ".tar.gz"))}
    if actual != expected:
        raise ValueError(f"Unexpected release archive set. Missing: {sorted(expected - actual)}. Extra: {sorted(actual - expected)}")
    lines = []
    for name in sorted(expected):
        with (output / name).open("rb") as archive:
            digest = hashlib.file_digest(archive, "sha256").hexdigest()
        lines.append(f"{digest}  {name}\n")
    (output / "SHA256SUMS.txt").write_text("".join(lines), encoding="ascii", newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("validate").add_argument("version", type=validate_version)
    stack = commands.add_parser("stack")
    stack.add_argument("version", type=validate_version)
    stack.add_argument("image")
    stack.add_argument("output", type=Path)
    native = commands.add_parser("native")
    native.add_argument("version", type=validate_version)
    native.add_argument("system", choices=SYSTEMS)
    native.add_argument("architecture", choices=ARCHITECTURES)
    native.add_argument("binary", type=Path)
    native.add_argument("notices", type=Path)
    native.add_argument("output", type=Path)
    checksums = commands.add_parser("checksums")
    checksums.add_argument("version", type=validate_version)
    checksums.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.command == "stack":
        package_stack(args.version, args.image, args.output)
    elif args.command == "native":
        package_native(args.version, args.system, args.architecture, args.binary, args.notices, args.output)
    elif args.command == "checksums":
        write_checksums(args.version, args.output)


if __name__ == "__main__":
    main()
