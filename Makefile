# Builds the app image locally. Run `make help`. Needs Docker with BuildKit (buildx).
#
#   make build-dev     @zerpto/ui from the local checkout (the link in package.json); tag :dev
#   make build-prod    @zerpto/ui from its GitHub tag; tag :<version>
#
# TEMPORARY, while web.ui is unstable: package.json has @zerpto/ui as `link:../web.ui`, so the dev build
# gets it through the named build context `web.ui`, and the prod build switches it to the git tag inside
# the build (see the Dockerfile header and scripts/ui-git.sh).
#
# The GitHub token (build secret GIT_AUTH_TOKEN, never stored in the image) comes from the
# environment variable GIT_AUTH_TOKEN, or from the file named by GIT_AUTH_TOKEN_FILE. With neither,
# no secret is passed, which works only while every repository the build reads is public.

IMAGE ?= zerpto/app

# Where web.ui is checked out (build-dev).
WEB_UI_DIR ?= ../web.ui

# The web.ui tag build-prod uses for @zerpto/ui. It must be pushed to GitHub and contain EditableTable
# and TableTotals, or the build fails; tag and push web.ui first.
UI_TAG ?= v0.1.1

# The tag of the production image: the repository version (scripts/version.py).
IMAGE_TAG ?= $(shell python3 scripts/version.py)

# Passed to docker build as is, for example DOCKER_BUILD_ARGS="--no-cache --progress=plain".
DOCKER_BUILD_ARGS ?=

COMMA := ,
SECRET := $(if $(GIT_AUTH_TOKEN_FILE),--secret id=GIT_AUTH_TOKEN$(COMMA)src=$(GIT_AUTH_TOKEN_FILE),$(if $(GIT_AUTH_TOKEN),--secret id=GIT_AUTH_TOKEN,))

.PHONY: help build build-dev build-prod

help:
	@echo "make build-dev    image $(IMAGE):dev; @zerpto/ui from $(WEB_UI_DIR)"
	@echo "make build-prod   image $(IMAGE):$(IMAGE_TAG); @zerpto/ui from the GitHub tag $(UI_TAG)"
	@echo "make build        same as build-dev"
	@echo ""
	@echo "Variables: WEB_UI_DIR, UI_TAG, IMAGE_TAG, IMAGE, DOCKER_BUILD_ARGS,"
	@echo "GIT_AUTH_TOKEN (environment) or GIT_AUTH_TOKEN_FILE (path to a file holding the token)."
	@echo "The tag $(UI_TAG) must be pushed to GitHub and contain EditableTable and TableTotals."

build: build-dev

build-dev:
	docker build \
		--build-context web.ui=$(WEB_UI_DIR) \
		$(SECRET) \
		$(DOCKER_BUILD_ARGS) \
		-t $(IMAGE):dev .

build-prod:
	@test -n "$(UI_TAG)" || { echo "UI_TAG is empty: set it, for example make build-prod UI_TAG=v0.1.1"; exit 1; }
	@test -n "$(IMAGE_TAG)" || { echo "IMAGE_TAG is empty: set it, for example make build-prod IMAGE_TAG=0.1.0"; exit 1; }
	docker build \
		--build-arg UI_SOURCE=git \
		--build-arg UI_TAG=$(UI_TAG) \
		$(SECRET) \
		$(DOCKER_BUILD_ARGS) \
		-t $(IMAGE):$(IMAGE_TAG) .
