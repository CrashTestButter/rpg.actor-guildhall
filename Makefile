CONTEXT ?= production
IMAGE    = guildhall:latest
STACK    = guildhall
COMPOSE  = compose.production.yaml
ENV_FILE = /root/guildhall/.env
REMOTE   = ~/guildhall

.PHONY: build deploy destroy logs ps env dev check release-public release-public-diff

## Development
dev:
	bun run dev

check:
	bun build src/index.ts --target=bun --outdir=./dist-check && rm -rf ./dist-check

## Production (runs against remote Docker via context; override CONTEXT env var)
build:
	docker --context $(CONTEXT) build -t $(IMAGE) .

deploy: build
	scp $(COMPOSE) $(CONTEXT):$(REMOTE)/
	ssh $(CONTEXT) 'set -a && . $(ENV_FILE) && set +a && cd $(REMOTE) && docker stack deploy -c $(COMPOSE) $(STACK)' \
	&& docker --context $(CONTEXT) service update --force $(STACK)_guildhall

destroy:
	docker --context $(CONTEXT) stack rm $(STACK)

logs:
	docker --context $(CONTEXT) service logs $(STACK)_guildhall --follow --tail 100

ps:
	docker --context $(CONTEXT) stack ps $(STACK)

## Database operations (runs inside the live container)
db-exec = docker --context $(CONTEXT) exec $$(docker --context $(CONTEXT) ps -q -f name=$(STACK)_guildhall)

reset-sessions:
	$(db-exec) bun -e "const{Database}=require('bun:sqlite');const db=new Database('/app/data/guildhall.db');db.exec('DELETE FROM atproto_oauth_sessions');console.log('cleared sessions')"

## Publish a clean squashed release of `main` to GitHub (`public-release` remote).
## Each run creates ONE new commit on `main-public` with main's tree, parented
## to the previous public release - GitHub sees a tidy linear release history.
## Only files tracked on `main` are included (CLAUDE.md and other untracked
## files are ignored automatically). Requires `main` to be committed.
## Usage: make release-public MSG="rename to your release summary"
DEV_BRANCH    = main
PUBLIC_BRANCH = main-public
PUBLIC_REMOTE = public-release
MSG          ?= stable snapshot

release-public-diff:
	@echo "Files changed since last public release:"
	@git diff --stat $(PUBLIC_BRANCH)..$(DEV_BRANCH) -- . ':(exclude)CLAUDE.md' || true

release-public:
	@git rev-parse --verify $(DEV_BRANCH) >/dev/null || (echo "error: branch '$(DEV_BRANCH)' not found"; exit 1)
	@git rev-parse --verify $(PUBLIC_BRANCH) >/dev/null || (echo "error: branch '$(PUBLIC_BRANCH)' not found"; exit 1)
	@MAIN_TREE=$$(git rev-parse $(DEV_BRANCH)^{tree}); \
	 PUB_TREE=$$(git rev-parse $(PUBLIC_BRANCH)^{tree}); \
	 if [ "$$MAIN_TREE" = "$$PUB_TREE" ]; then \
	   echo "No changes between $(DEV_BRANCH) and $(PUBLIC_BRANCH) - nothing to release."; \
	   exit 0; \
	 fi; \
	 PARENT=$$(git rev-parse $(PUBLIC_BRANCH)); \
	 NEW_COMMIT=$$(git commit-tree "$$MAIN_TREE" -p "$$PARENT" -m "Release $$(date +%Y-%m-%d): $(MSG)"); \
	 git update-ref refs/heads/$(PUBLIC_BRANCH) "$$NEW_COMMIT"; \
	 echo "Built $(PUBLIC_BRANCH) commit $$NEW_COMMIT"; \
	 echo "Pushing to $(PUBLIC_REMOTE)..."; \
	 git push $(PUBLIC_REMOTE) $(PUBLIC_BRANCH):main

## One-time: create .env + dir on the server
env:
	ssh $(CONTEXT) 'mkdir -p $(REMOTE)'
	@echo "Edit the .env file on the server:"
	@echo "  ssh $(CONTEXT) 'vi $(ENV_FILE)'"
