# How nginx reaches the API. Included by every location that forwards to it (app.inc).
#
# Plain HTTP to the service called 'api', for a network only the two of them share: compose, on one
# machine. Where other systems share the network, a deployment mounts another file over this one -
# deploy/openshift/base/web/api.inc encrypts the connection and checks the API's certificate.

proxy_pass http://api:8080;
proxy_http_version 1.1;
proxy_set_header Connection "";
proxy_set_header Host $host;

# Overwritten, never appended to: a client cannot pass its own chain through. The API trusts these
# headers (ASPNETCORE_FORWARDEDHEADERS_ENABLED) because nothing but this proxy can reach it - the API
# publishes no port, and on OpenShift a NetworkPolicy admits only this pod.
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Forwarded-Proto $scheme;
