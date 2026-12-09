# IoThings local infrastructure

Start MongoDB 8.0 (which is compatible with the roadmap’s MongoDB 7.0+ target)
and Mosquitto with:

```bash
docker compose -f docker/docker-compose.yml up -d
```

On a standard Docker Engine, initialise the replica set and schema through the
bootstrap profile:

```bash
docker compose -f docker/docker-compose.yml --profile bootstrap run --rm replica-init
```

The project’s local Kiri runtime does not support host-gateway hairpin traffic.
For that runtime, use the direct bootstrap path and provide the current bridge
addresses:

```bash
docker cp scripts/init-replica.js iothings-mongo1:/tmp/init-replica.js
docker exec -e REPLICA_HOSTS="$(docker inspect iothings-mongo1 --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'):27017,$(docker inspect iothings-mongo2 --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'):27018,$(docker inspect iothings-mongo3 --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'):27019" iothings-mongo1 mongosh --port 27017 /tmp/init-replica.js
```

The host-facing application URI remains `localhost:27017,localhost:27018,localhost:27019`.
