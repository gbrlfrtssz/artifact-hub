// The list on the Hub. To add a project: an entry here, a cover in tools/covers/ and its folder in tools/build.py.
// Every new Home Screen widget goes in the Widgets category.
// wide: large tile on a phone.
// Pole and Shark Legends are hidden, not deleted: their covers stay and their entries are in commit 603dbcc.
// pack: which download the project belongs to (packs.json). Without it the tile is only an online link.
window.HUB = {
  offline: true,
  version: '2.8.1',
  groups: [
    {
      id: 'games',
      name: 'Games',
      items: [
        {
          id: 'footy',
          name: 'Footy Legends',
          sub: 'Rugby league arcade',
          url: '../legends/footy/',
          pack: 'legends',
          wide: 1,
        },
        {
          id: 'speccy',
          name: 'Speccy Legends',
          sub: 'Aussie rules arcade',
          url: '../legends/speccy/',
          pack: 'legends',
        },
        {
          id: 'spike',
          name: 'Spike Legends',
          sub: 'Volleyball World Cup',
          url: '../legends/spike/',
          pack: 'legends',
        },
        {
          id: 'hoop',
          name: 'Hoop Legends',
          sub: 'NBA five on five',
          url: '../legends/hoop/',
          pack: 'legends',
          wide: 1,
        },
      ],
    },
    {
      id: 'photo',
      name: 'Photography',
      items: [
        {
          id: 'gllry',
          name: 'Gllry',
          sub: 'Photo portfolio. Offline, it shows the photos you have already seen',
          url: 'apps/gllry/',
          pack: 'gllry',
          wide: 1,
        },
        {
          id: 'photoeditor',
          name: 'Afterframe',
          sub: 'Crop, film looks, colour harmony, RAW, masks and reels',
          url: 'apps/photoeditor/',
          pack: 'photoeditor',
          wide: 1,
        },
      ],
    },
    {
      id: 'work',
      name: 'Work',
      items: [
        {
          id: 'issueone',
          name: 'Issue One',
          sub: 'Plans trips, learns from each one and makes magazines. New itineraries open in Claude',
          url: 'apps/issueone/',
          pack: 'issueone',
          wide: 1,
        },
        {
          id: 'shiftboard',
          name: 'Shiftboard',
          sub: 'Give away, pick up and swap shifts. Needs internet for the shifts',
          url: 'apps/shiftboard/',
          pack: 'shiftboard',
        },
      ],
    },
    {
      id: 'training',
      name: 'Training',
      items: [
        {
          id: 'chess',
          name: 'Chess Companion',
          sub: 'Reads a board and explains the best moves. Best on a computer',
          url: 'apps/chess/',
          pack: 'chess',
          wide: 1,
        },
      ],
    },
    {
      id: 'kitchen',
      name: 'Kitchen',
      items: [
        {
          id: 'crumbs',
          name: 'Crumbs',
          sub: 'Recipes, starters and a step by step baking mode, with times you can correct',
          url: '../crumbs/',
          pack: 'crumbs',
          wide: 1,
        },
      ],
    },
    {
      id: 'widgets',
      name: 'Widgets',
      items: [
        {
          id: 'bus',
          name: 'Bus and tram',
          sub: 'Home Screen widget with the next trip',
          url: 'https://claude.ai/artifact/589WDNRf8bcHrRRNQVL3nG',
          wide: 1,
        },
        {
          id: 'payslipwidget',
          name: 'Payslip widget',
          sub: 'Home Screen widget with the next pay and a calendar of work days',
          url: 'https://claude.ai/artifact/NrbQuqoEJXMCjufpDTNrtf',
          wide: 1,
        },
      ],
    },
    {
      id: 'online',
      name: 'Online versions',
      items: [
        {
          id: 'newsletter',
          name: 'Newsletter',
          sub: 'Monthly editions, MVP votes, QR poster and the group chat message',
          url: 'https://claude.ai/artifact/DMGpTfjQU4Q2QG2nCVRL24',
        },
        {
          id: 'payslip',
          name: 'Payslip',
          sub: 'Roster, pay, bills and history, in three looks',
          url: 'https://claude.ai/artifact/4d4FXpJpuUwtRw44Ewiz6V',
        },
        {
          id: 'barrington',
          name: 'Barrington Study Assistant',
          sub: 'Units, resources and assessments',
          url: 'https://claude.ai/artifact/WYFfciGs2qPTgK9GkPhZe1',
        },
        {
          id: 'chassi',
          name: 'Chassi',
          sub: 'Reads a used car or motorcycle ad and says if it is worth buying',
          url: 'https://claude.ai/artifact/8h6M9Uzdzz67ZTHbxkupsW',
        },
      ],
    },
  ],
};
