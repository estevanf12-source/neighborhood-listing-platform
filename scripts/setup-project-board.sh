#!/usr/bin/env bash
# Lab 4: create the GitHub Project board, labels, story issues, and the team planning issue.
# Run from the repo root AFTER pushing the branch with docs/discovery/.
# Needs: gh CLI signed in with project scope  ->  gh auth refresh -s project
# Usage: REPO=owner/name BRANCH=feature/lab4-discovery ./scripts/setup-project-board.sh
set -euo pipefail

REPO="${REPO:-estevanf12-source/neighborhood-listing-platform}"
BRANCH="${BRANCH:-feature/lab4-discovery}"
OWNER="${REPO%%/*}"
DOC="https://github.com/${REPO}/blob/${BRANCH}/docs/discovery"
TITLE="Team Beacon — Lab 4 MVP Backlog"

command -v jq >/dev/null || { echo "jq is required (brew install jq)"; exit 1; }

echo "== Labels"
mk() { gh label create "$1" --repo "$REPO" --color "$2" --force >/dev/null; }
mk "type:story" 1D76DB; mk "mvp:week8" 0E8A16; mk "assumption" FBCA04
mk "priority:high" B60205; mk "priority:medium" D93F0B; mk "priority:low" C2E0C6
mk "size:S" BFDADC; mk "size:M" 5319E7; mk "size:L" 000000; mk "planning" 7057FF

echo "== Project"
PNUM=$(gh project create --owner "$OWNER" --title "$TITLE" --format json | jq -r .number)
PID=$(gh project view "$PNUM" --owner "$OWNER" --format json | jq -r .id)
gh project link "$PNUM" --owner "$OWNER" --repo "$REPO" >/dev/null || true

# Board columns: Backlog, Ready, In Progress, Review, Done
gh project field-create "$PNUM" --owner "$OWNER" --name "Stage" --data-type SINGLE_SELECT \
  --single-select-options "Backlog,Ready,In Progress,Review,Done" >/dev/null
gh project field-create "$PNUM" --owner "$OWNER" --name "Owner (proposed)" --data-type TEXT >/dev/null

FIELDS=$(gh project field-list "$PNUM" --owner "$OWNER" --format json)
STAGE_ID=$(jq -r '.fields[] | select(.name=="Stage") | .id' <<<"$FIELDS")
OWNER_FID=$(jq -r '.fields[] | select(.name=="Owner (proposed)") | .id' <<<"$FIELDS")
opt() { jq -r --arg n "$1" '.fields[] | select(.name=="Stage") | .options[] | select(.name==$n) | .id' <<<"$FIELDS"; }
BACKLOG=$(opt "Backlog"); READY=$(opt "Ready")

add_item() { # $1 issue url, $2 stage option id, $3 owner text
  local iid
  iid=$(gh project item-add "$PNUM" --owner "$OWNER" --url "$1" --format json | jq -r .id)
  gh project item-edit --project-id "$PID" --id "$iid" --field-id "$STAGE_ID" --single-select-option-id "$2" >/dev/null
  gh project item-edit --project-id "$PID" --id "$iid" --field-id "$OWNER_FID" --text "$3" >/dev/null
}

echo "== Story issues"
# id | priority | size | owner | mvp(yes/no) | assumption(yes/no) | title | trace
STORIES=$(cat <<'EOF'
US-01|high|M|Estevan|yes|no|As a property professional, I want to create a validated listing draft|N1-01, N1-02, F-01
US-02|high|S|Eric|no|no|As a property professional, I want to update price and status|N1-03
US-03|high|M|Estevan|yes|no|As a broker/approver, I want to approve or reject listing drafts|N1-04
US-04|medium|M|Grace|no|no|As a property professional, I want inquiry counts per listing|N1-06
US-05|high|S|Vanessa|yes|no|As a home seeker, I want to browse listings by neighborhood or ZIP|N1-05, F-04
US-06|high|M|Grace|yes|no|As a local sponsor, I want to preview and approve my sponsor card|N2-02, N2-04
US-07|high|S|Eric|yes|no|As a local sponsor, I want placements to start and end on set dates|N2-07, F-04
US-08|medium|M|Vanessa|no|no|As a local sponsor, I want aggregate click and call counts|N2-06, N2-08
US-09|medium|S|Eric|no|no|As a local sponsor, I want to target specific ZIP codes|N2-03, F-04
US-10|high|S|Grace|yes|no|As a content reviewer, I want a claim checklist for sponsor copy|N2-05, N1-08
US-11|high|S|Vanessa|yes|no|As a home seeker on a phone or assistive tech, I want accessible cards|N1-07, F-06
US-12|low|L|Unassigned|no|yes|As a property professional, I want to import listing data|N1-02, ASSUMPTION U-05
EOF
)

while IFS='|' read -r id pri size owner mvp assum title trace; do
  labels="type:story,priority:${pri},size:${size}"
  [[ $mvp == yes ]] && labels+=",mvp:week8"
  [[ $assum == yes ]] && labels+=",assumption"
  body="**Story:** ${title}.

**Trace:** ${trace} (source notes are SIMULATED)
**Priority / size:** ${pri} / ${size}
**Proposed owner:** ${owner} (confirm in the planning issue)

Acceptance criteria and full story text: ${DOC}/08-user-stories.md
Workflow: ${DOC}/09-content-approval-workflow.md"
  url=$(gh issue create --repo "$REPO" --title "${id}: ${title}" --body "$body" --label "$labels")
  stage=$BACKLOG; [[ $mvp == yes ]] && stage=$READY
  add_item "$url" "$stage" "$owner"
  echo "  $id -> $url"
done <<<"$STORIES"

echo "== Planning issue"
PLAN_BODY="## Team Beacon — Lab 4 planning

Discovery package: ${DOC}/README.md
**All interview data is SIMULATED.** No outreach without instructor approval (see ${DOC}/04-invitation-and-consent.md).

### Proposed Week 8 MVP (label \`mvp:week8\`, Stage = Ready)
US-01, US-03, US-05, US-06, US-07, US-10, US-11. Rationale: ${DOC}/10-mvp-plan.md

### Decisions needed from the team
- [ ] Confirm owners for each story (Grace, Eric, Vanessa, Estevan)
- [ ] Agree on MVP scope or swap stories
- [ ] Decide whether to request instructor approval for one real interview
- [ ] Each member adds their AI log entry to ${DOC}/ai-provenance-log.md

### Open questions
U-01 to U-06 in ${DOC}/06-themes-and-uncertainties.md"
PLAN_URL=$(gh issue create --repo "$REPO" --title "Lab 4: Team planning — MVP scope, owners, open questions" \
  --body "$PLAN_BODY" --label "planning")
add_item "$PLAN_URL" "$BACKLOG" "Team"

echo
echo "Done. Project: https://github.com/users/${OWNER}/projects/${PNUM}"
echo "Planning issue: ${PLAN_URL}"
echo "In the project, set the Board view's 'Column by' to Stage (View menu > Column by > Stage)."
