# ADR 0001 — Local Store and Process Boundaries

English | [简体中文](0001-local-store-and-engines.zh-CN.md)

[Documentation index](../README.md) · [Project README](../../README.md)

## Context

The original GoDocs design retained GoThrough's Go/Gin composition, React/Vite frontend, YAML precedence, and embedded web build from GoThrough commit `d6344dcfb4646dafd86c237ac5adb2f525f6bd4c`. Its domain called for document revisions and durable processing jobs.

## Decision

Use a local JSON catalog to publish document metadata and folder changes together. Keep document bytes and task results in confined files. Hold an exclusive OS lock for one running instance per data directory. An embedded transactional index remains an option if future workspace size or concurrent writes require it, with a data-compatible migration.

Use native Go libraries for lightweight conversions and explicit process boundaries for optional executable adapters. Keep licensing review for distributed components separate from the MIT grant for GoDocs source.

## Status

The storage decision remains in effect. The early implementation used a separate ONLYOFFICE integration and text-oriented PDF-to-Word conversion. Current releases use embedded ZetaOffice editing and describe browser providers and PDF reconstruction in the current guides. [Architecture](../ARCHITECTURE.md) · [Browser processing](0003-browser-processing.md) · [Licenses](../LICENSES.md)
