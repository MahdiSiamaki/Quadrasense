# The SIEM collector's CA

Mounted read-only into the API at `/etc/quadrasense/siem` (`SQM_SYSLOG_CA_DIR`). When the SOC's collector
presents a certificate from a CA the system does not trust, put that CA's PEM file on the server - never in
this repository - point `SQM_SYSLOG_CA_DIR` at its directory, and name the file in `SQM_SYSLOG_CA_FILE` as the
API sees it, for example `/etc/quadrasense/siem/soc-ca.pem`. ADR-028 says what is checked.
