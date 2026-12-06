# ADR 0002 — Shared builds and explicit publication

English | [简体中文](0002-build-and-release.zh-CN.md)

[Documentation index](../README.md) · [Project README](../../README.md)

This records the earlier engineering review. The current distribution uses a single image and deploys Office by default. [Current release workflow](../RELEASE.md)

The engineering review compared GoDocs `fa620fdf7b6e2689eec4d0b05cd733623d880136506c5c2c70dc05944ee99721` with the GoThrough default branch at `d6344dcfb4646dafd86c237ac5adb2f525f6bd4c`. It covered root and frontend READMEs, documentation, agent rules, Makefile, Docker/Compose, configuration examples, ignore/attribute rules, runtime pins and lockfiles, scripts, deployment files and GitHub workflows.

## Historical Review Findings

| Classification | Finding and decision |
| --- | --- |
| Already present | Both use Go/Gin, React/Vite and YAML plus environment. GoDocs already had embedded builds, locked dependencies, Compose profiles, genuine document fixtures, engine confinement and a live Office job. |
| Needs improvement | Adopt the default Make build, shared resources, BuildKit cache and log rotation from GoThrough. Extend dependency stamp invalidation and stage assets before replacing the embed directory. Split Office and base defaults. Exercise persistence, TLS and custom ports. |
| Missing | Add package verification for six targets, build-only native checks, reusable smoke tests, typed issue templates, bilingual release/logging docs and an audited draft retry path. |
| Owner-controlled distribution | GoDocs uses Docker Hub credentials and repository naming like GoThrough. The earlier GoDocs workflow published lightweight images automatically when an owner-authorized version tag is pushed, with manual dispatch for retries; Docker publication and the GitHub Release draft are independent jobs gated by CI and Office integration. Stable latest and SHA aliases follow the GoThrough policy. Office, external engine licensing, sandbox capability checks and architecture-specific smoke have separate acceptance rules. |

The runtime design remains governed by [ADR 0001](0001-local-store-and-engines.md). [GoDocs reviewed tree](https://github.com/MARETU01/godocs/tree/fa620fdf7b6e2689eec4d0b05cd733623d880136506c5c2c70dc05944ee99721) · [GoThrough reviewed tree](https://github.com/MARETU01/gothrough/tree/d6344dcfb4646dafd86c237ac5adb2f525f6bd4c)
