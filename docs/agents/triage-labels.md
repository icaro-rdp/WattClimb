# Triage Labels

The skills speak in terms of five canonical triage state roles and category roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

## State roles

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `status:triage`      | Maintainer needs to evaluate this issue  |
| `needs-info`               | `status:needs-info`  | Waiting on reporter for more information |
| `ready-for-agent`          | `status:ready-agent` | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `status:ready-human` | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

## Category roles

| Category in mattpocock/skills | Label in our tracker | Meaning                          |
| ----------------------------- | -------------------- | -------------------------------- |
| `bug`                         | `bug`                | Bugfixes — something is broken   |
| `enhancement`                 | `enhancement`        | Dev implementation / feature     |
| `documentation` *(extra)*     | `documentation`      | Documentation updates            |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from these tables.

Edit the middle column to match whatever vocabulary you actually use.
