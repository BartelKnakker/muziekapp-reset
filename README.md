# Wachtwoord-herstelpagina

Statische webpagina waar de link uit de herstel-e-mail naartoe gaat. Werkt op elk apparaat
(pc, telefoon, elke mail-app). Op een telefoon met de app biedt hij ook "Open in de app" aan.

Hoe het werkt:
1. In de app: *Wachtwoord vergeten?* → Supabase stuurt een e-mail.
2. De link in de e-mail gaat naar Supabase, die doorstuurt naar deze pagina met een tijdelijke
   herstelsessie in het `#fragment` van de URL (dat deel wordt nooit naar de webserver gestuurd).
3. De pagina haalt het token meteen uit de adresbalk, toont een formulier en slaat het nieuwe
   wachtwoord op via `PUT /auth/v1/user`. Daarna wordt de herstelsessie beëindigd.

Veiligheid: geen externe scripts, strikte Content-Security-Policy (alleen verbinding met het
Supabase-project), `no-referrer`, `noindex`. `config.js` bevat alleen de publieke *publishable key*.

## Publiceren op GitHub Pages

1. Maak op github.com een **openbare** repository, bijvoorbeeld `muziekapp-reset`.
2. Zet de bestanden uit deze map (inclusief `.nojekyll`) in de root van die repository.
3. Repository → *Settings → Pages* → *Source: Deploy from a branch* → branch `main`, map `/ (root)`.
4. De pagina staat daarna op `https://<gebruikersnaam>.github.io/muziekapp-reset/`.
5. Supabase-dashboard → *Authentication → URL Configuration → Redirect URLs*: voeg die URL toe.
6. Zet in `.env.local` van de app:
   `EXPO_PUBLIC_PASSWORD_RESET_URL=https://<gebruikersnaam>.github.io/muziekapp-reset/`
   en herstart Metro (`npm start`).

## Lokaal testen

Serveer de map met een willekeurige statische server (bijv. `npx serve web/reset-password`) en open
`http://localhost:<poort>/#access_token=...&type=recovery`. Zonder geldig token toont de pagina een melding.

Unit-tests voor de logica: `__tests__/resetPage.test.js`.
