// Chaque paire : deux mots assez proches pour qu'on puisse bluffer.
// L'ordre n'a pas d'importance, le jeu tire au sort lequel va aux civils.
window.WORD_CATEGORIES = [
  {
    id: "gaming",
    label: "Gaming",
    pairs: [
      ["Fortnite", "Apex Legends"], ["Minecraft", "Terraria"], ["FIFA", "PES"],
      ["Call of Duty", "Battlefield"], ["League of Legends", "Dota"], ["Valorant", "Counter-Strike"],
      ["PlayStation", "Xbox"], ["Nintendo Switch", "Game Boy"], ["Pokémon", "Digimon"],
      ["Pikachu", "Rondoudou"], ["GTA", "Watch Dogs"], ["Rayman", "Crash Bandicoot"],
      ["Assassin's Creed", "Prince of Persia"], ["Elden Ring", "Dark Souls"], ["Clash Royale", "Brawl Stars"],
      ["Among Us", "Fall Guys"], ["Rocket League", "Trackmania"], ["Mario Kart", "Crash Team Racing"],
      ["Tetris", "Candy Crush"], ["Sonic", "Mario"], ["Les Sims", "Animal Crossing"],
      ["Just Dance", "Guitar Hero"], ["Wii Sports", "Wii Fit"], ["Bowser", "Ganondorf"],
      ["Peach", "Zelda"], ["Pac-Man", "Space Invaders"], ["Lapins Crétins", "Minions"],
      ["Dofus", "Wakfu"], ["Clair Obscur : Expedition 33", "Final Fantasy"], ["Karmine Corp", "Team Vitality"],
      ["Hollow Knight", "Celeste"], ["Steam", "Epic Games"], ["Manette", "Clavier"],
      ["Lag", "Bug"], ["Skin", "Emote"], ["Battle pass", "Loot box"], ["Checkpoint", "Sauvegarde"],
      ["PNJ", "Boss"], ["Overwatch", "Team Fortress"], ["Donkey Kong", "Diddy Kong"],
      ["Speedrun", "Tryhard"], ["Twitch", "YouTube Gaming"], ["The Witcher", "Skyrim"]
    ]
  },
  {
    id: "anime",
    label: "Animé & manga",
    pairs: [
      ["Naruto", "Sasuke"], ["Goku", "Vegeta"], ["One Piece", "Fairy Tail"], ["Luffy", "Ace"],
      ["Zoro", "Sanji"], ["L'Attaque des Titans", "Demon Slayer"], ["Death Note", "Code Geass"],
      ["Les Chevaliers du Zodiaque", "Dragon Ball Z"], ["Olive et Tom", "Inazuma Eleven"], ["Nicky Larson", "Cobra"],
      ["Sailor Moon", "Card Captor Sakura"], ["Jujutsu Kaisen", "Chainsaw Man"], ["Gojo", "Sukuna"],
      ["My Hero Academia", "One Punch Man"], ["Hunter x Hunter", "Yu Yu Hakusho"], ["Gon", "Kirua"],
      ["Bleach", "Soul Eater"], ["Le Voyage de Chihiro", "Princesse Mononoké"], ["Totoro", "Ponyo"],
      ["Kakashi", "Itachi"], ["Sharingan", "Byakugan"], ["Kamehameha", "Rasengan"],
      ["Fullmetal Alchemist", "Fire Force"], ["Blue Lock", "Haikyuu"], ["Slam Dunk", "Kuroko no Basket"],
      ["Solo Leveling", "Tower of God"], ["Doraemon", "Hamtaro"], ["Albator", "Goldorak"],
      ["Les Mystérieuses Cités d'or", "Ulysse 31"], ["Shonen", "Seinen"], ["Manga", "Webtoon"],
      ["Crunchyroll", "ADN"], ["Japan Expo", "Paris Games Week"], ["Nami", "Robin"],
      ["Freezer", "Cell"], ["Spy x Family", "Kaguya-sama"], ["Light Yagami", "Lelouch"],
      ["Club Dorothée", "Récré A2"], ["Ken le Survivant", "Jojo's Bizarre Adventure"], ["Eren", "Livaï"],
      ["Tanjiro", "Zenitsu"], ["Shenron", "Les Dragon Balls"]
    ]
  },
  {
    id: "quotidien",
    label: "Quotidien",
    pairs: [
      ["Café", "Thé"], ["Métro", "RER"], ["Bus", "Tramway"], ["Boulangerie", "Pâtisserie"],
      ["Douche", "Bain"], ["Oreiller", "Couette"], ["Brosse à dents", "Fil dentaire"], ["Lunettes", "Lentilles"],
      ["Parapluie", "K-way"], ["Clé", "Badge"], ["Ascenseur", "Escalator"], ["Frigo", "Congélateur"],
      ["Micro-ondes", "Four"], ["Canapé", "Fauteuil"], ["Chaussettes", "Chaussons"], ["Tongs", "Claquettes"],
      ["Sac à dos", "Sacoche"], ["Carte Vitale", "Carte d'identité"], ["Pass Navigo", "Ticket de métro"],
      ["Uber Eats", "Deliveroo"], ["Leboncoin", "Vinted"], ["Lidl", "Aldi"], ["Carrefour", "Auchan"],
      ["La Poste", "Point relais"], ["Bac", "Brevet"], ["Collège", "Lycée"], ["Cantine", "Self"],
      ["Prof", "Pion"], ["Stylo", "Feutre"], ["Cahier", "Classeur"], ["Trousse", "Cartable"],
      ["WhatsApp", "Snapchat"], ["Instagram", "TikTok"], ["Netflix", "Disney+"], ["Wifi", "4G"],
      ["Chargeur", "Batterie externe"], ["AirPods", "Casque"], ["Doudoune", "Parka"], ["Écharpe", "Bonnet"],
      ["Coloc", "Studio"], ["Voisin", "Gardien"], ["Apéro", "Brunch"], ["Sieste", "Grasse matinée"],
      ["Lessive", "Vaisselle"], ["Aspirateur", "Balai"], ["Lave-vaisselle", "Lave-linge"],
      ["Réveil", "Alarme"], ["Mairie", "Préfecture"], ["Pharmacie", "Hôpital"], ["Kiné", "Ostéo"]
    ]
  },
  {
    id: "geo",
    label: "Géographie",
    pairs: [
      ["Paris", "Marseille"], ["Lyon", "Bordeaux"], ["Lille", "Strasbourg"], ["Nice", "Cannes"],
      ["Bretagne", "Normandie"], ["Martinique", "Guadeloupe"], ["Alpes", "Pyrénées"], ["Seine", "Loire"],
      ["Rhône", "Garonne"], ["Tour Eiffel", "Arc de Triomphe"], ["Louvre", "Musée d'Orsay"],
      ["Notre-Dame", "Sacré-Cœur"], ["Versailles", "Chambord"], ["Disneyland Paris", "Parc Astérix"],
      ["Futuroscope", "Puy du Fou"], ["Biarritz", "Arcachon"], ["Dune du Pilat", "Falaises d'Étretat"],
      ["Camargue", "Provence"], ["Toulouse", "Montpellier"], ["Nantes", "Rennes"], ["Belgique", "Suisse"],
      ["Québec", "Montréal"], ["Espagne", "Portugal"], ["Italie", "Grèce"], ["Maroc", "Algérie"],
      ["Sénégal", "Côte d'Ivoire"], ["Japon", "Corée du Sud"], ["New York", "Los Angeles"],
      ["Atlantique", "Méditerranée"], ["Manche", "Mer du Nord"], ["Gare du Nord", "Gare de Lyon"],
      ["Orly", "Roissy"], ["Saint-Tropez", "Monaco"], ["Annecy", "Chamonix"], ["Calanques", "Gorges du Verdon"],
      ["Tahiti", "Nouvelle-Calédonie"], ["Corse", "Sardaigne"], ["La Réunion", "Île Maurice"],
      ["Mont-Saint-Michel", "Carcassonne"], ["Champs-Élysées", "Montmartre"], ["Londres", "Dublin"],
      ["Périphérique", "Autoroute"]
    ]
  },
  {
    id: "bouffe",
    label: "Bouffe",
    pairs: [
      ["Croissant", "Pain au chocolat"], ["Raclette", "Fondue"], ["Tartiflette", "Gratin dauphinois"],
      ["Crêpe", "Gaufre"], ["Camembert", "Brie"], ["Comté", "Emmental"], ["Croque-monsieur", "Panini"],
      ["Kebab", "Tacos"], ["McDo", "Burger King"], ["Quick", "KFC"], ["Nutella", "Confiture"],
      ["Couscous", "Tajine"], ["Bœuf bourguignon", "Blanquette de veau"], ["Cassoulet", "Choucroute"],
      ["Moules-frites", "Huîtres"], ["Escargots", "Cuisses de grenouille"], ["Quiche lorraine", "Tarte flambée"],
      ["Macaron", "Éclair"], ["Mille-feuille", "Paris-Brest"], ["Madeleine", "Financier"],
      ["Galette des rois", "Bûche de Noël"], ["Foie gras", "Saumon fumé"], ["Champagne", "Crémant"],
      ["Orangina", "Oasis"], ["Ice Tea", "Coca"], ["Kinder Bueno", "Twix"], ["Haribo", "Carambar"],
      ["Petit Beurre", "Prince"], ["Pain d'épices", "Brioche"], ["Chips", "Pop-corn"], ["Sushi", "Maki"],
      ["Pizza", "Calzone"], ["Carbonara", "Bolognaise"], ["Frites", "Potatoes"], ["Merguez", "Chipolata"],
      ["Mayonnaise", "Ketchup"], ["Sauce algérienne", "Sauce samouraï"], ["Babybel", "Kiri"],
      ["Danette", "Flamby"], ["Chouquette", "Profiterole"], ["Pastis", "Rosé"], ["Ratatouille", "Piperade"],
      ["Bounty", "Mars"], ["Pho", "Ramen"]
    ]
  },
  {
    id: "ecran",
    label: "Ciné, séries & télé",
    pairs: [
      ["Astérix", "Obélix"], ["Les Visiteurs", "OSS 117"], ["Bienvenue chez les Ch'tis", "Les Tuche"],
      ["Intouchables", "Le Dîner de cons"], ["Kaamelott", "Caméra Café"], ["Plus belle la vie", "Demain nous appartient"],
      ["Lupin", "La Casa de Papel"], ["Dix pour cent", "Validé"], ["Les Bronzés", "Camping"],
      ["Taxi", "Fast and Furious"], ["Le Grand Bleu", "Le Cinquième Élément"], ["Louis de Funès", "Bourvil"],
      ["Jean Dujardin", "Omar Sy"], ["Kad Merad", "Dany Boon"], ["Gad Elmaleh", "Jamel Debbouze"],
      ["La Haine", "Banlieue 13"], ["Le Petit Nicolas", "L'Élève Ducobu"], ["Scènes de ménages", "Fais pas ci, fais pas ça"],
      ["Miraculous", "Totally Spies"], ["Code Lyoko", "Galactik Football"], ["Oggy et les cafards", "Zig et Sharko"],
      ["Tintin", "Spirou"], ["Gaston Lagaffe", "Boule et Bill"], ["Lucky Luke", "Les Schtroumpfs"],
      ["Joséphine ange gardien", "Camping Paradis"], ["Koh-Lanta", "Fort Boyard"], ["Les Marseillais", "Les Anges"],
      ["Qui veut gagner des millions", "Le Maillon faible"], ["Questions pour un champion", "Des chiffres et des lettres"],
      ["N'oubliez pas les paroles", "The Voice"], ["Top Chef", "Cauchemar en cuisine"], ["TPMP", "Quotidien"],
      ["Léa Seydoux", "Marion Cotillard"], ["Titeuf", "Le Petit Spirou"], ["Les Choristes", "La Famille Bélier"],
      ["Mortel", "Marianne"], ["Le Bureau des légendes", "Engrenages"], ["Kev Adams", "Ahmed Sylla"]
    ]
  },
  {
    id: "musique",
    label: "Musique FR",
    pairs: [
      ["Jul", "Naps"], ["Booba", "Kaaris"], ["Ninho", "Gazo"], ["Aya Nakamura", "Angèle"],
      ["Stromae", "Orelsan"], ["Nekfeu", "Lomepal"], ["Johnny Hallyday", "Michel Sardou"], ["Édith Piaf", "Dalida"],
      ["Serge Gainsbourg", "Jacques Brel"], ["Daft Punk", "David Guetta"], ["Indochine", "Téléphone"],
      ["Céline Dion", "Mylène Farmer"], ["Gims", "Soprano"], ["IAM", "NTM"], ["MC Solaar", "Oxmo Puccino"],
      ["Vianney", "Kendji Girac"], ["Zaz", "Louane"], ["Clara Luciani", "Juliette Armanet"], ["SCH", "Damso"],
      ["Hamza", "Tiakola"], ["PNL", "Sexion d'Assaut"], ["Solidays", "Vieilles Charrues"], ["Les Enfoirés", "Star Academy"],
      ["Christophe Maé", "Calogero"], ["Francis Cabrel", "Jean-Jacques Goldman"], ["Renaud", "Alain Souchon"],
      ["Bigflo et Oli", "Vald"], ["Deezer", "Spotify"], ["Fête de la musique", "Eurovision"],
      ["Werenoi", "Tiakola"], ["Maître Gims", "Dadju"], ["Diam's", "Keny Arkana"], ["Rohff", "La Fouine"],
      ["Charles Aznavour", "Jacques Dutronc"], ["Rap", "Slam"], ["Zouk", "Kompa"], ["Accordéon", "Harmonica"]
    ]
  },
  {
    id: "sport",
    label: "Sport",
    pairs: [
      ["PSG", "OM"], ["Mbappé", "Griezmann"], ["Zidane", "Platini"], ["Benzema", "Giroud"],
      ["Ligue 1", "Premier League"], ["Roland-Garros", "Wimbledon"], ["Tour de France", "Giro"],
      ["Teddy Riner", "David Douillet"], ["Tony Parker", "Victor Wembanyama"], ["Rugby", "Football américain"],
      ["Tournoi des Six Nations", "Coupe du monde de rugby"], ["Antoine Dupont", "Romain Ntamack"], ["Pétanque", "Mölkky"],
      ["Handball", "Volley"], ["Léon Marchand", "Florent Manaudou"], ["Stade de France", "Parc des Princes"],
      ["Ballon d'Or", "Soulier d'or"], ["Carton jaune", "Carton rouge"], ["Penalty", "Coup franc"],
      ["Ski", "Snowboard"], ["Surf", "Skate"], ["Judo", "Karaté"], ["Boxe", "MMA"],
      ["Ciryl Gane", "Francis Ngannou"], ["Formule 1", "MotoGP"], ["Pierre Gasly", "Esteban Ocon"],
      ["Rallye", "Karting"], ["Marathon", "Semi-marathon"], ["Musculation", "CrossFit"], ["Yoga", "Pilates"],
      ["Ping-pong", "Badminton"], ["Thierry Henry", "Didier Drogba"], ["OL", "ASSE"], ["Vélodrome", "Geoffroy-Guichard"],
      ["Coupe du monde 98", "Coupe du monde 2018"], ["Basket", "Handball"], ["Escalade", "Accrobranche"]
    ]
  },
  {
    id: "internet",
    label: "Internet & persos",
    pairs: [
      ["Squeezie", "Inoxtag"], ["Cyprien", "Norman"], ["Amixem", "Joyca"], ["Z Event", "Téléthon"],
      ["Kameto", "Gotaga"], ["ZeratoR", "Ponce"], ["Michou", "Mastu"], ["GP Explorer", "Speedons"],
      ["Cyril Hanouna", "Yann Barthès"], ["Napoléon", "Louis XIV"], ["Marie Curie", "Simone Veil"],
      ["Victor Hugo", "Émile Zola"], ["Molière", "Racine"], ["Le Petit Prince", "Les Misérables"],
      ["14 juillet", "Nouvel An"], ["Coluche", "Pierre Desproges"], ["Thomas Pesquet", "Neil Armstrong"],
      ["Philippe Etchebest", "Cyril Lignac"], ["Nabilla", "Kim Kardashian"], ["Brigitte Bardot", "Catherine Deneuve"],
      ["Coco Chanel", "Yves Saint Laurent"], ["Louis Vuitton", "Hermès"], ["Renault", "Peugeot"],
      ["2CV", "4L"], ["TGV", "TER"], ["SNCF", "RATP"], ["Ouigo", "BlaBlaCar"], ["Minitel", "Fax"],
      ["Tamagotchi", "Game Boy"], ["Cartes Pokémon", "Images Panini"], ["Tecktonik", "Mannequin challenge"],
      ["Skyblog", "MSN"], ["Wikipédia", "Doctissimo"], ["Mister V", "Kev Adams"], ["McFly et Carlito", "Les Inconnus"],
      ["Mamie", "Papi"], ["Père Noël", "Petite souris"], ["Mozart", "Beethoven"]
    ]
  }
];
