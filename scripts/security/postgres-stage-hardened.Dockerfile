# PFM STAGING ONLY. Image not deployed to any database automatically.
# Base official PostgreSQL 18.7 on Alpine, immutable digest.
FROM golang:1.27.4-alpine3.24@sha256:70bd7ddea8b6cbe5d6943cde279d6b67feb10cc924fb9100d1d8757c1575b280 AS gosu-builder
WORKDIR /src
# The Go module proxy delivers the exact commit and the checksum database verifies
# it, so the builder needs neither git nor any extra package.
RUN go mod init gosu-build \
    && go get github.com/tianon/gosu@29b939aa5bd4dc588af765b8248f6e39150d2565 golang.org/x/sys@v0.44.0 \
    && CGO_ENABLED=0 GOTOOLCHAIN=local go build -trimpath -ldflags="-s -w" -o /out/gosu github.com/tianon/gosu \
    && go version -m /out/gosu > /tmp/gosu-modules \
    && test "$(grep -Fc 'golang.org/x/sys	v0.44.0' /tmp/gosu-modules)" -eq 1

FROM postgres:18.7-alpine3.23@sha256:339a86bf416979bb4d3d2e30a1f9e096e7302564faff4151b804cf53463059d5
COPY --from=gosu-builder --chmod=0755 /out/gosu /usr/local/bin/gosu
# The official entrypoint supports a non-root start. A volume made by an older
# image must belong to postgres (uid 70 on Alpine) before this one uses it.
USER 70:70
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD ["sh", "-c", "pg_isready --quiet --username=\"${POSTGRES_USER:-postgres}\""]
