FROM alpine:latest
RUN apk add --no-cache python3 nodejs bash \
    && adduser -D -s /bin/sh runner
USER runner
WORKDIR /tmp/code
