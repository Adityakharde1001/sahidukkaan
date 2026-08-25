# Project Blueprint

**Project Name:** Sahi Dukkan

**Version:** 1.0.0

**Document Status:** Draft

**Last Updated:** 20 July 2026

---

# 1. Purpose

The Project Blueprint serves as the master engineering document for the Sahi Dukkan project.

It defines the standards, architecture, development rules, repository organization, coding conventions, documentation practices, and workflows that every contributor must follow throughout the lifecycle of the project.

The objective of this blueprint is to ensure consistency, scalability, maintainability, and professional software engineering practices from the first line of code to production deployment.

This document acts as the single source of truth for how the project is organized and developed.

---

# 2. Objectives

The primary objectives of this blueprint are:

- Maintain a clean and organized repository.
- Ensure consistent coding practices.
- Define clear folder responsibilities.
- Establish documentation standards.
- Simplify onboarding for future developers.
- Improve long-term maintainability.
- Reduce technical debt.
- Support scalable application development.
- Create production-ready software engineering practices.

# 3. Repository Structure

## 3.1 Purpose

The Sahi Dukkan repository is organized using a modular, scalable, and maintainable structure.

Each top-level directory has a single well-defined responsibility. This organization minimizes confusion, prevents code duplication, and enables the project to scale from an MVP to a production-grade platform.

No file or folder should exist without a clear purpose.

---

## 3.2 Top-Level Directory Structure

| Directory | Purpose |
|-----------|---------|
| `.github/` | GitHub workflows, issue templates, pull request templates, and repository automation. |
| `.vscode/` | Workspace-specific Visual Studio Code settings and recommended extensions. |
| `apps/` | Runnable applications such as the web app, mobile app, admin dashboard, and backend API. |
| `archive/` | Deprecated, historical, or experimental files that are no longer actively used but should be preserved. |
| `assets/` | Static project assets including branding, icons, images, fonts, and illustrations. |
| `database/` | Database schema, migrations, seed data, backups, and database-related resources. |
| `docs/` | All project documentation including architecture, requirements, research, APIs, deployment, and roadmap. |
| `infrastructure/` | Deployment infrastructure such as Docker, cloud configuration, monitoring, networking, and server setup. |
| `packages/` | Shared libraries, reusable components, utilities, types, and common configurations. |
| `scripts/` | Automation scripts for setup, development, deployment, maintenance, and project utilities. |
| `tests/` | Unit tests, integration tests, end-to-end tests, and performance testing resources. |

---

## 3.3 Repository Principles

The repository follows the following principles:

- Every directory must have a clearly defined responsibility.
- No duplicate functionality should exist.
- Documentation must remain synchronized with implementation.
- Shared code belongs in the `packages` directory.
- Application-specific code belongs inside `apps`.
- Static assets must remain inside `assets`.
- Database-related resources belong only inside `database`.
- All documentation belongs inside `docs`.
- Experimental work should be isolated and moved to `archive` if no longer active.

---

## 3.4 Repository Goals

The repository structure has been designed to achieve the following goals:

- Scalability
- Maintainability
- Readability
- Collaboration
- Consistency
- Separation of Concerns
- Professional Software Engineering Practices