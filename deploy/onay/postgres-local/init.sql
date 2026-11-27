\getenv dev_password ONAY_PG_DEV_PASSWORD
\getenv test_password ONAY_PG_TEST_PASSWORD

CREATE ROLE onay_local_user LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
  PASSWORD :'dev_password';
CREATE ROLE onay_test_user LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
  PASSWORD :'test_password';

CREATE DATABASE onay_local OWNER onay_local_user;
CREATE DATABASE onay_test OWNER onay_test_user;
REVOKE CONNECT ON DATABASE onay_local, onay_test, postgres, template0, template1 FROM PUBLIC;
COMMENT ON DATABASE onay_test IS 'onay-local-pg16-test';

\connect onay_test
GRANT EXECUTE ON FUNCTION pg_catalog.pg_control_system() TO onay_test_user;
