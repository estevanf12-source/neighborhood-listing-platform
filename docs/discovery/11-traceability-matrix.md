# 11 — Requirements Traceability Matrix (Extension)

| Story | Source notes | Facts / assumptions | Theme | Acceptance criteria | Planned verification | MVP |
|-------|--------------|---------------------|-------|---------------------|----------------------|-----|
| US-01 | N1-01, N1-02 | F-01, A-01 | T7 | Yes (2) | Zod/unit tests on form schema | ✅ |
| US-02 | N1-03 | — | T2 | Yes (2) | Integration test: update → public read | — |
| US-03 | N1-04 | F-05, A-02 | T1 | Yes (3) | RLS role-matrix test (approver vs author vs anon) | ✅ |
| US-04 | N1-06 | A-03 | T4 | Not yet (M) | — | — |
| US-05 | N1-05 | F-04 | T3 | Yes (2) | Component test + screen reader check | ✅ |
| US-06 | N2-02, N2-04 | A-05 | T1 | Yes (2) | E2E: unapproved card never renders | ✅ |
| US-07 | N2-07 | F-04 | T2 | Yes (2) | Query test with fixed dates | ✅ |
| US-08 | N2-06, N2-08 | A-06 | T4 | Not yet (M) | — | — |
| US-09 | N2-03 | F-04, A-04 | T3 | Not yet (M) | — | — |
| US-10 | N2-05, N1-08 | F-03, A-08 | T5 | Yes (2) | Unit test on flagged-term detector; ARIA audit | ✅ |
| US-11 | N1-07 | F-06, A-07 | T6 | Yes (3) | Keyboard walkthrough, 200% zoom, Lighthouse ≥ 95 | ✅ |
| US-12 | N1-02 | **ASSUMPTION** A-01, U-05 | T7 | Not yet (L) | — | — |

**Coverage:** 12/12 stories trace to a note ID; 1 story (US-12) also depends on an unconfirmed
assumption and is labeled. All source notes are **simulated**.
