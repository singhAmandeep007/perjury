FROM golang:1.26-alpine AS build
WORKDIR /src
COPY backend/ .
RUN go build -o /eshop .

FROM alpine:3.22
COPY --from=build /eshop /eshop
ENTRYPOINT ["/eshop"]
