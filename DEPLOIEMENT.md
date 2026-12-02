# Mise en ligne de Women Business sur un VPS (OVH)

Le site fonctionne de deux façons :

- **Sans serveur** (aperçu, fichiers ouverts directement) : mode démonstration, les comptes restent dans le navigateur.
- **Avec le serveur** `server/server.js` : vrais comptes (adhérentes, partenaires, bureau), mots de passe protégés, base de données SQLite. C'est ce mode qu'on installe sur le VPS.

Le serveur n'a **aucune dépendance** à installer : il suffit de Node.js 22.5 ou plus récent.

## 1. Préparer le VPS (Ubuntu ou Debian)

```bash
sudo apt update && sudo apt install -y nginx git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo useradd --system --create-home --shell /usr/sbin/nologin womenbusiness
sudo -u womenbusiness git clone https://github.com/beatrice971pro-art/womenbusiness971.git /home/womenbusiness/site
```

## 2. Lancer le site en service (redémarre tout seul)

Créer `/etc/systemd/system/womenbusiness.service` :

```ini
[Unit]
Description=Site Women Business
After=network.target

[Service]
User=womenbusiness
WorkingDirectory=/home/womenbusiness/site
ExecStart=/usr/bin/node server/server.js
Restart=always
Environment=PORT=3000
Environment=HOST=127.0.0.1
Environment=TRUST_PROXY=1
Environment=COOKIE_SECURE=1
Environment=DATA_DIR=/home/womenbusiness/donnees
Environment=SITE_URL=https://womenbusiness971.fr
# Envoi des e-mails de confirmation d'adresse (boîte e-mail OVH de l'association)
Environment=SMTP_HOST=ssl0.ovh.net
Environment=SMTP_PORT=465
Environment=SMTP_USER=contact@womenbusiness971.fr
Environment=SMTP_PASS=mot-de-passe-de-la-boite-mail
# Clé secrète de la notification HelloAsso (une longue suite de caractères au hasard)
Environment=HELLOASSO_CLE=remplacez-par-une-longue-cle-aleatoire
# Première administratrice : créée au premier démarrage, puis retirez ces deux lignes.
Environment=ADMIN_EMAIL=bureau@exemple.fr
Environment=ADMIN_PASSWORD=un-mot-de-passe-long-et-unique

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now womenbusiness
sudo systemctl status womenbusiness
```

Une fois connectée avec ce compte, retirez les lignes `ADMIN_EMAIL` et `ADMIN_PASSWORD`, puis `sudo systemctl daemon-reload && sudo systemctl restart womenbusiness`.

## 3. nginx et HTTPS

`/etc/nginx/sites-available/womenbusiness` :

```nginx
server {
    server_name womenbusiness971.fr www.womenbusiness971.fr;
    client_max_body_size 2m;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/womenbusiness /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d womenbusiness971.fr -d www.womenbusiness971.fr
```

(Remplacez le nom de domaine par le vôtre, après l'avoir fait pointer vers l'adresse IP du VPS dans l'espace OVH.)

## 4. Mettre à jour le site

```bash
cd /home/womenbusiness/site && sudo -u womenbusiness git pull && sudo systemctl restart womenbusiness
```

## 5. Sauvegarder les comptes

Toutes les données sont dans le dossier `DATA_DIR` (`womenbusiness.db`). Une copie quotidienne suffit :

```bash
sudo crontab -e
# ajouter :
15 3 * * * sqlite3 /home/womenbusiness/donnees/womenbusiness.db ".backup /home/womenbusiness/sauvegarde-$(date +\%u).db"
```

(`sudo apt install -y sqlite3` ; on garde ainsi 7 jours de sauvegardes.)

## Billetterie HelloAsso / AssoConnect

- **Tarif normal** : collez le lien public de l'événement dans `js/events.js` (champ `billetterie`). Il apparaît sur l'accueil et dans la fiche de l'événement.
- **Tarif adhérente** : créez un tarif réservé (ou un code promo) sur HelloAsso / AssoConnect, puis collez son lien dans *Mon espace › Billetterie adhérente*. Seules les adhérentes connectées et à jour le voient.
- Les adhésions sont activées à la main par le bureau dans *Mon espace › Adhésions*, à réception de la cotisation.

## Documents et annuaire

- **Documents** (supports et replays pour les adhérentes ; kit de communication, bilans de visibilité et conventions pour les partenaires) : le bureau les dépose sur Google Drive, YouTube (vidéo « non répertoriée ») ou Dropbox, puis colle le lien dans *Mon espace › Documents*. Le site ne stocke pas les fichiers, seulement les liens : chaque lien n'est montré qu'aux personnes concernées.
- **Annuaire des membres** : une adhérente n'y apparaît que si elle coche la case de consentement dans *Mon espace › Ma fiche* ; elle peut la décocher à tout moment. L'annuaire n'est visible que des adhérentes à jour. Le téléphone n'y est jamais affiché.

## Achats, participations et avis

- **Notification HelloAsso** : dans HelloAsso, *Mon compte › Intégrations et API › Notifications*, indiquez l'adresse
  `https://womenbusiness971.fr/api/helloasso?cle=` suivie de la valeur de `HELLOASSO_CLE`. Chaque billet ou cotisation payé arrive alors dans l'historique de la personne (même adresse e-mail), et une cotisation de l'année active son adhésion.
- Pour qu'un billet soit relié au bon événement, le lien HelloAsso de l'événement doit être renseigné (tarif normal dans `js/events.js` ou tarif adhérente dans *Billetterie adhérente*).
- **Confirmation de l'adresse e-mail** : les achats ne sont rattachés à un compte qu'après confirmation de l'adresse (lien envoyé par e-mail). Cela évite qu'une personne crée un compte avec l'adresse d'une autre pour voir ses achats ou profiter de son adhésion. Sans envoi d'e-mails configuré, le bureau peut confirmer une adresse dans *Adhésions*.
- **AssoConnect, espèces, virement** : le bureau ajoute l'achat dans *Participations et avis*, et y marque les présences.
- **Avis** : possibles après l'événement, pour les personnes ayant un billet (non marquées absentes). Le bureau peut masquer un avis.
- **Événements des partenaires** : proposés depuis l'espace partenaire, publiés dans l'Agenda après validation dans *Partenaires*. Une modification repasse par la validation.

## QR codes (carte d'adhérente et billets)

- Chaque adhérente a une **carte numérique** dans *Mon espace › Mon adhésion*. Les partenaires scannent le QR code avec l'appareil photo de leur téléphone : la page affiche le prénom, l'initiale du nom et la validité de l'adhésion, rien d'autre. Une carte perdue ou partagée se remplace d'un clic (l'ancien QR code cesse de fonctionner).
- Chaque **billet** de l'historique a son QR code (*Mes achats et avis › Mon billet*). Le jour J, le bureau ouvre *Accueil et pointage*, choisit l'événement et scanne les billets avec la caméra du téléphone ou de la tablette : la présence est enregistrée (et les doublons ou billets d'un autre événement sont signalés). Saisie du code à la main possible si la caméra n'est pas disponible.
- La caméra ne fonctionne que sur un site en **HTTPS** (étape certbot ci-dessus).
- Les QR codes sont fabriqués sur le site, sans service extérieur (bibliothèques libres dans `js/vendor/`).

## Dons ponctuels

- Créez un formulaire de **don** sur HelloAsso, puis collez son lien dans `js/config.js` (champ `don`). Le bouton « Faire un don » apparaît alors sur la page *L'association* et dans le pied de page de tout le site.
- Les dons arrivent dans l'historique de la donatrice (même adresse e-mail, une fois confirmée) et dans *Mon espace › Participations et avis › Dons* pour le bureau, avec le total de l'année. Un don ajouté au moment d'acheter un billet est aussi reconnu.
- Dons en espèces ou par virement : le bureau les saisit dans le même onglet (type « Don »).
- Reçus fiscaux : ne passez `recuFiscal` à `true` que si l'association y a droit (intérêt général). Les reçus eux-mêmes sont délivrés par HelloAsso, si l'option est activée dans votre formulaire.

## Contrôle du tarif adhérente

Le lien HelloAsso du tarif adhérente n'est montré qu'aux adhérentes connectées, mais une adhérente peut le transmettre. Le site repère donc chaque billet payé au tarif adhérente (formulaire réservé ou montant) et, **au scan du billet à l'entrée**, affiche « Tarif adhérente à vérifier » si l'acheteuse n'a pas d'adhésion active. Le bureau peut alors demander la carte d'adhérente, proposer d'adhérer ou de régler la différence. Ces billets sont aussi signalés dans la liste des participations.
