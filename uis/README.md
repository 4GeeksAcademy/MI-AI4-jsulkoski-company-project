# `uis` folder

This folder contains **all projects with a user interface** for the cross-functional AI Engineering company project — for example: a public website, admin dashboard frontend, ecommerce UI, customer portals, Streamlit/Gradio app or other frontend-only tools.

The two main projects stored here are:

- **`website`** — the company's public-facing web presence.
- **`backoffice`** — the internal admin application. This is the ideal place to develop multiple solutions within a single project: authentication, people management, operations management, internal communication, and other back-office capabilities.

The Nexova internal workspace is being consolidated incrementally: `application/` hosts the shared back-office shell, supplier directory, and integrated incident-analysis route. The legacy incident Vite app in `backoffice/` remains separately runnable, while `talent-pipeline-tracker/` remains a separate app because it has a different API contract. Do not treat the `backoffice/` folder name as the overall shell. See [`application/README.md`](./application/README.md) for startup instructions. Keep the public `website/` outside the authenticated back-office.

Organize `uis/` by **different concerns** — each subfolder covers a distinct area of the company (for example, public web vs internal operations) and includes its own technical and functional documentation.

- **Main purpose**: to centralize in a single place all frontend applications that support the company's use cases.
- **Recommendation**: document in this file (or in sub-READMEs) the applications you add, their objective, the technology used, and how to run them.

> _Estas instrucciones también están disponibles en [español](./README.es.md)._
