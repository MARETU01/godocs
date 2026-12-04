#!/bin/sh
set -eu

native_path() {
    path=$(printf '%s' "$1" | tr -d '\r')
    if command -v cygpath >/dev/null 2>&1; then
        cygpath -u "$path"
    else
        printf '%s\n' "$path"
    fi
}

append_notices() {
    for notice in "$2"/*; do
        [ -f "$notice" ] || continue
        name=${notice##*/}
        case "$(printf '%s' "$name" | tr '[:lower:]' '[:upper:]')" in
            LICEN[CS]E*|NOTICE*|COPYING*|PATENTS*|OFL.txt)
                printf '\n--- %s / %s ---\n' "$1" "$name"
                cat "$notice"
                printf '\n'
                ;;
        esac
    done
}

case "${1:-}" in
    go)
        append_notices Go "$(native_path "$(go env GOROOT)")"
        modules=$(go list -m -f '{{if and .Version .Dir}}{{.Path}}@{{.Version}}|{{.Dir}}{{end}}' all)
        printf '%s\n' "$modules" | while IFS='|' read -r label directory; do
            [ -n "$directory" ] || continue
            append_notices "$label" "$(native_path "$directory")"
        done
        ;;
    npm)
        frontend=$(cd "${2:-frontend}" && pwd -P)
        packages=$(npm --prefix "$frontend" ls --omit=dev --all --parseable)
        printf '%s\n' "$packages" | while IFS= read -r directory; do
            [ -n "$directory" ] || continue
            directory=$(native_path "$directory")
            case "$directory" in
                "$frontend"/node_modules/*)
                    append_notices "${directory#"$frontend"/node_modules/}" "$directory"
                    ;;
            esac
        done
        for asset in cmaps standard_fonts wasm iccs; do
            append_notices "pdfjs-dist/$asset" "$frontend/node_modules/pdfjs-dist/$asset"
        done
        printf '\n--- Tesseract trained models / Apache License ---\n'
        cat "${3:-$(dirname "$0")/../deploy/tessdata.LICENSE}"
        for notice in "$frontend"/dist/assets/pandoc-wasm-*/COPYING.md \
            "$frontend"/dist/assets/pandoc-wasm-*/COPYRIGHT \
            "$frontend"/dist/assets/libreoffice-wasm-*/*-license.txt \
            "$frontend"/dist/assets/libreoffice-wasm-*/runtime-notice.txt \
            "$frontend"/dist/assets/zetaoffice-*/*-license.txt \
            "$frontend"/dist/assets/zetaoffice-*/runtime-COPYING*.txt \
            "$frontend"/dist/assets/zetaoffice-*/runtime-notice.txt; do
            printf '\n--- %s ---\n' "${notice#"$frontend"/dist/assets/}"
            cat "$notice"
        done
        ;;
    *) printf '%s\n' 'Usage: sh scripts/notices.sh go|npm [frontend]' >&2; exit 2 ;;
esac
