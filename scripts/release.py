"""Validate version tags and package the GoDocs Compose deployment."""
import argparse
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = re.compile(r"v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*))?")
IMAGE = re.compile(r"docker\.io/[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9._-]*:(v[0-9A-Za-z.-]+)")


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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("validate").add_argument("version", type=validate_version)
    stack = commands.add_parser("stack")
    stack.add_argument("version", type=validate_version)
    stack.add_argument("image")
    stack.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.command == "stack":
        package_stack(args.version, args.image, args.output)


if __name__ == "__main__":
    main()
