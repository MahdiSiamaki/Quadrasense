# How nginx reaches the API on OpenShift, in place of the image's own api.inc (deploy/images/web/api.inc): the
# connection is encrypted, and nginx checks that it is the API it talks to. The certificate is the platform's, for
# the name api.<namespace>.svc; the environment's overlay says which namespace that is (namespace.inc).
include /etc/nginx/sqm/namespace.inc;

proxy_pass https://api:8443;
proxy_ssl_name $sqm_api_name;
proxy_ssl_server_name on;
proxy_ssl_verify on;
proxy_ssl_verify_depth 2;
proxy_ssl_trusted_certificate /etc/quadrasense/ca/service-ca.crt;
proxy_ssl_protocols TLSv1.2 TLSv1.3;

proxy_http_version 1.1;
proxy_set_header Connection "";
proxy_set_header Host $host;
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Forwarded-Proto $scheme;
