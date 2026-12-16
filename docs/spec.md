# Spec: Accountable

This file is a short summary of Accountable as it is today: the problem it solves, what it is, how it's built, and an index of the area files in `docs/specs/`, which hold the detail. A change edits this file and the area files it affects on its branch, so that once the change is merged, they describe the product with that change in it. Each change's own intent and plan are in `docs/changes/<branch name>/`. The first change, the MVP, is in `docs/changes/mvp/`.

The stack is in `docs/TECH_STACK.md`. The look follows the brand skill (`.claude/skills/brand/`) and the design reference in `specs/look.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

**Who uses it:** one salesperson, on their own computer, every day. The rest of the sales team joins later. No other systems are involved yet.

**Five sections:**

| Section | What it's for |
|---|---|
| Dashboard | The landing page: how sales are going at a glance, and the follow-ups that need doing |
| Organizations | The companies we do business with, each with its contacts and deals |
| Contacts | The people we deal with, including leads and customers, each with a timeline |
| Deals | The potential sales, each with its stage, value, close date and timeline |
| Pipeline | The deals as cards on a board, one column per stage, moved by dragging |

**Four kinds of record:**

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with, usually at an organization, with a status of lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal:** a potential sale, with an organization and a main contact, moving through six stages.
- **Activity:** a note, call or email that happened, or needs to happen, with a contact or a deal, with an optional follow-up date.

It's for a laptop or desktop screen, has a light mode and a dark mode, and comes with realistic sample data (`specs/sample-data.md`).

**Not in Accountable yet:**

- Sign-in, user accounts, several people sharing the same data, or a record of who did what
- Reaching Accountable from anywhere but the computer it runs on
- A layout for phones
- Following the device's own light or dark setting
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags or custom fields
- Changing the pipeline stages
- Importing or exporting data

## How it's built

A React app in the browser talks JSON over HTTP to a FastAPI backend under `/api`, which keeps the data in a SQLite file through SQLAlchemy Core. `npm run dev` starts both on 127.0.0.1. The code is grouped by feature on both sides. The details are in `specs/architecture.md`.

## Index

Read this file first, then only the area files a change touches.

| Area file | What it covers |
|---|---|
| [`specs/app.md`](specs/app.md) | What every screen shares: the general requirements (running, saving, offline, browsers, speed, formats, "today", wording), the layout and addresses, the tables, record pages, deleting, and forms and messages |
| [`specs/look.md`](specs/look.md) | Light and dark mode, the visual design (type, surfaces, colors and contrast, badges, controls, charts, the Signal design reference, dark mode), and how the frontend applies them |
| [`specs/organizations.md`](specs/organizations.md) | The organization record, deleting one, its table and page, its data model and API |
| [`specs/contacts.md`](specs/contacts.md) | The contact record, deleting one, its table and page, its data model and API |
| [`specs/deals.md`](specs/deals.md) | The deal record, stages and probability, what a stage change does, late deals, deleting one, its table and page, its data model and API, stage changes and rounding in the backend |
| [`specs/activities.md`](specs/activities.md) | The activity record, timelines, follow-ups, deleting one, logging activity, its data model and API |
| [`specs/pipeline.md`](specs/pipeline.md) | The board: card order, columns, cards, moving a card, its API, and how the frontend does it |
| [`specs/dashboard.md`](specs/dashboard.md) | Which date counts, the figures, monthly charts, funnel, open pipeline by stage, follow-ups, recent activity, and its API |
| [`specs/sample-data.md`](specs/sample-data.md) | The sample data and seeding |
| [`specs/architecture.md`](specs/architecture.md) | How it's built as a whole: the servers, the repo layout and how the code is organized, the data model's shared rules, the API's conventions, the backend and frontend design, performance, and the choices that keep later steps open |
| [`specs/development.md`](specs/development.md) | The commands, the quality bar, the testing design, the checks, the hooks, CI and the subagents |
