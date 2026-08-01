# Clean, memorable commands for recording. Run `make help` to see them all.

.DEFAULT_GOAL := help

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

up: ## Build + start the whole stack
	docker compose up -d --build
	@echo ""
	@echo "  Grafana     -> http://localhost:3000  (no login)"
	@echo "  Prometheus  -> http://localhost:9090"
	@echo "  Gateway     -> http://localhost:8080/checkout?item=widget"
	@echo ""
	@echo "  Now run:  make load"

down: ## Stop everything
	docker compose down

clean: ## Stop everything AND wipe stored data (fresh start)
	docker compose down -v

load: ## Generate traffic (Ctrl-C to stop). Override rate: make load RATE=20
	@bash load/generate.sh

one: ## Fire a single checkout (grab its trace_id from the logs)
	curl -s "http://localhost:8080/checkout?item=widget" | (jq . 2>/dev/null || cat)

logs: ## Tail logs from the 3 app services
	docker compose logs -f gateway orders payments

ps: ## Show container status
	docker compose ps

.PHONY: help up down clean load one logs ps
