# Hosting dashboard.vicecapital.org

Deploy the GitHub checkout to a Linux web service with Node.js 22, Bash and Python 3. This service serves the published dashboard files and runs the four existing server functions under their original URLs. Route the dedicated hostname `dashboard.vicecapital.org` to this service.

Run the build and checks from the checkout root.

```sh
COMMIT_REF="$(git rev-parse HEAD)" CONTEXT=production bash scripts/vice-publish-netlify.sh
node tests/vice-deploy-privacy.cjs
node --test tests/vice-dashboard-host.mjs
```

The runtime needs `dist/site`, `server/dashboard.mjs` and `netlify/functions` from the same build. Start the service from the checkout with `node server/dashboard.mjs`. It listens on the host-provided `PORT`, defaulting to 3000. Terminate HTTPS at the hosting provider.

Set the existing server-only configuration in the host's secret manager. TURN uses `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `TURN_SHARED_SECRET` and `TURN_HOSTNAME`. The OUV handler uses `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` or `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Preserve the existing setting for `VICE_OUV_EXECUTION_ENABLED`. Market queries require outbound HTTPS to Yahoo Finance.

After adding the hostname to the service, add the provider-supplied record for `dashboard` in Spaceship and verify HTTPS. Configure the production Supabase Auth site URL and allowed redirect URLs for the dashboard and apply the required Edge Function origin and passkey configuration before testing member login. Confirm the release commit at `/deployment.json`, then test sign-in, charts, calls and certificate verification before pointing the Framer VIP LOGIN links to the new hostname.

## Hosted Worker release

The hosted dashboard uses the same site files and market handlers. Run the public build above with COMMIT_REF set to the GitHub commit and CONTEXT set to production. Run `node --test tests/vice-dashboard-worker.mjs tests/vice-dashboard-edge-origins.cjs` to generate and check both bundles. Use `dist/worker/index.js` as the hosted Worker entry point. The Node server is an alternative runtime for the same release.

Deploy the three files in `dist/vice-dashboard` together as the JWT-verified Supabase Edge Function `vice-dashboard`, with `index.js` as the entry point. Supabase supplies its own project URL and API keys within this function. Configure the existing TURN relay hostname and shared secret in Supabase. Keep the OUV execution flag disabled unless the issuer's existing authorization process enables it.

When updating CORS on existing Edge Functions, preserve each deployed function's other code and its private dependencies. The live institutional function includes additional MFA handling. The trading-source function includes a private release module. Reconcile those files against the live version before deployment.
