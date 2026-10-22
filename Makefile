.PHONY: dev web server mobile install lint test clean help

help:
	@echo "Golden Memories - available make targets:"
	@echo "  make dev        Run server + web in parallel"
	@echo "  make web        Run web frontend only"
	@echo "  make server     Run backend API only"
	@echo "  make install    Install all dependencies"
	@echo "  make lint       Lint web + server"
	@echo "  make test       Run server tests"
	@echo "  make clean      Remove node_modules"

install:
	cd web && npm install
	cd server && npm install
	cd src && npm install

dev:
	concurrently "make web" "make server"

web:
	cd web && npm run dev

server:
	cd server && npm run dev

lint:
	cd web && npm run lint
	cd server && npm run lint

test:
	cd server && npm test

clean:
	Remove-Item -Recurse -Force web/node_modules -ErrorAction SilentlyContinue
	Remove-Item -Recurse -Force server/node_modules -ErrorAction SilentlyContinue
	Remove-Item -Recurse -Force src/node_modules -ErrorAction SilentlyContinue
