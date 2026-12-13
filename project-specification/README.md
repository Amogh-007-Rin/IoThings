# Project specification

This module contains focused implementation notes for individual parts of the
IoThings platform.

## Contents

- [Documents](#documents)
- [Related documentation](#related-documentation)
- [Specification ownership](#specification-ownership)

## Documents

| File                 | Scope                                                    |
| -------------------- | -------------------------------------------------------- |
| project-structure.md | Repository boundaries and ownership                      |
| server-config.md     | API, authentication, database, and runtime configuration |
| web-app-config.md    | Web application setup and frontend configuration         |
| desktop-config.md    | Tauri desktop shell and packaging configuration          |

## Related documentation

These notes complement the implementation READMEs:

- [Client](../client/README.md)
- [Server](../server/README.md)
- [Docker](../docker/README.md)
- [Scripts](../scripts/README.md)

## Specification ownership

Use this directory for decisions and configuration contracts. Put operational
commands in the relevant module README and long-term requirements in
project-specifications/.
