# Typst para la alternativa del spike S2. Plan A era la imagen oficial ghcr.io/typst/typst:0.15.1, pero el
# daemon de Docker Desktop de la máquina del spike responde «denied» al bajarla (aunque el manifest se lee sin
# credenciales con curl). Plan B, este: el binario estático del release v0.15.1, verificado por sha256.
# Geist sale del paquete npm, la misma versión que usan front/ y tools/node.
# Se construye desde la carpeta del prototipo: docker build -f alternatives/typst/Dockerfile -t s2-typst .
FROM node:24-bookworm-slim AS fonts
WORKDIR /f
RUN npm install --no-audit --no-fund geist@1.9.2 \
 && mkdir /fonts && cp node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf /fonts/

FROM debian:bookworm-20261104-slim
ARG TARGETARCH
ARG TYPST_VERSION=0.15.1
ARG SHA_AMD64=a6d077d0a95eed5a2eba715b2dae06be954f624ccbf85758a03f389ded33118c
ARG SHA_ARM64=5aa8d74a3d906e60ea12a66ac2f37f8eef1b14cbad7182a745e393a10c23dcee
RUN set -eux; \
    apt-get update; apt-get install -y --no-install-recommends ca-certificates curl xz-utils; \
    case "${TARGETARCH:-amd64}" in \
      amd64) T=x86_64-unknown-linux-musl; S=$SHA_AMD64 ;; \
      arm64) T=aarch64-unknown-linux-musl; S=$SHA_ARM64 ;; \
      *) echo "arquitectura no soportada: $TARGETARCH"; exit 1 ;; \
    esac; \
    curl -fsSL -o /tmp/typst.tar.xz "https://github.com/typst/typst/releases/download/v${TYPST_VERSION}/typst-${T}.tar.xz"; \
    echo "$S  /tmp/typst.tar.xz" | sha256sum -c -; \
    tar -xJf /tmp/typst.tar.xz -C /tmp; mv /tmp/typst-${T}/typst /usr/local/bin/typst; \
    rm -rf /tmp/typst*; apt-get purge -y curl xz-utils; apt-get autoremove -y; rm -rf /var/lib/apt/lists/*; \
    typst --version
COPY --from=fonts /fonts /fonts
COPY alternatives/typst/cv.typ /typst/cv.typ
WORKDIR /typst
ENTRYPOINT ["typst"]
