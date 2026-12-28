# Positiv Documentation

Welcome to the Positiv project documentation. This directory contains all technical documentation, guides, and architectural decisions for the project.

## Table of Contents

### 🏗️ Architecture Decision Records (ADRs)

We use [Log4brains](https://github.com/thomvaill/log4brains) to manage ADRs. Browse them with:

```bash
pnpm adr:preview  # Opens browser with ADR knowledge base
```

The full list, grouped by area and with each record's status, lives in
[`architecture/decisions/index.md`](./architecture/decisions/index.md) — the single
source of truth. Add every new ADR there, not here.

To create a new ADR: `pnpm adr:new`

### 📖 Domain Glossary

- [CONTEXT.md](../CONTEXT.md) - The project's vocabulary: Public Site vs Platform, Editor, Page, Section, Person, Testimonial

### 🔧 Development

- [AGENTS.md](../AGENTS.md) - Entry file for agents: non-negotiable rules and where to read about each task
- [Workflow](./workflow.md) - Commands, plan approval, definition of done, commits, pull requests and tickets
- [Architecture overview](./architecture/overview.md) - Project structure, patterns and code guidelines
- [Database](./database.md) - Data access, migrations, grants and advisors
- [Testing guidelines](./testing-guidelines.md) - Suites, TDD and how to write tests
- [Agent tooling](./agent-tooling.md) - Shared Claude Code settings and MCP servers
- [Design system](./design-system.md) - The new design's tokens, light and dark, type, space, shapes and rules

### 💳 Operations

- [Payments runbook](./payments-runbook.md) - Asaas webhook queue, inbox, email outbox, refunds, and trying the flow in dev
- [Roles and permissions](./rbac.md) - What each role and permission opens, and where it is checked
- [Database audit](./database-audit.md) - Monthly production database checklist: security, grants, performance, platform

### 📁 Temporary Plans

- [plans/](./plans/) - Temporary implementation plans for Jira tickets (deleted after PR creation)

## About This Documentation

This documentation follows these principles:

1. **Living Documentation** - Updated as the project evolves
2. **Decision Records** - Important architectural decisions are documented with context
3. **Practical Guides** - Step-by-step instructions for common workflows
4. **Searchable** - Clear titles and structure for easy navigation

## Contributing to Documentation

When adding new documentation:

1. **ADRs** - Use `pnpm adr:new` to create interactively, then list it in `architecture/decisions/index.md`
2. Update this README with links to new documents that are not ADRs
3. Keep language clear and concise
4. Include examples where helpful

## Quick Links

- [Project README](../README.md)
- [Environment Setup](../.env.schema)
