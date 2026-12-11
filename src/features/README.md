# Feature boundaries

Keep domain components, hooks, services, types, and utilities within their feature. Pages compose features. Features can use shared code, but shared code should never import a feature.

`detector/` uses a TanStack Query mutation with a replaceable analysis service. The view replays preprocessing after the service responds. Face and crop coordinates come from that response, including when the opt-in development service supplies illustrated fixtures. See the [frontend README](../../README.md#fastapi-handoff) for the adapter contract.

Keep methodology content and evaluation data in their own features. Source reported metrics from the saved experiment artifacts.
