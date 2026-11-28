const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'schmooze.json');

function createSeedData() {
  const now = new Date();
  const addDays = (days) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const users = [
    {
      id: 'u1',
      username: 'alex_chen',
      name: 'Alex Chen',
      age: 26,
      gender: 'Non-binary',
      location: 'Lower Manhattan, NY',
      lat: 40.7209,
      lng: -73.9973,
      bio: 'Product designer by day, board game strategist & espresso snob by night. Looking for people to laugh at bad tech memes with.',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop',
      interests: ['Coffee', 'Board Games', 'Design', 'Photography', 'Indie Music'],
      humorArchetype: 'Tech Cynic & Pun Enthusiast',
      memeDna: { tech: 92, sarcasm: 85, wholesome: 65, gaming: 78, food: 80, dating: 70 },
      verified: true,
      companionProfile: {
        enabled: true,
        bio: 'Happy to show newcomers around SoHo/LES, grab specialty coffee, or be your +1 at gallery openings.',
        rateType: 'free',
        hourlyRate: 0,
        skills: ['City Guide', 'Coffee Tasting', 'Photography'],
        languages: ['English', 'Mandarin'],
        availability: 'Weeknights & Weekends',
        meetupPref: 'Both 1:1 & Groups'
      }
    },
    {
      id: 'u2',
      username: 'maya_lin',
      name: 'Maya Lin',
      age: 25,
      gender: 'Woman',
      location: 'Williamsburg, Brooklyn',
      lat: 40.7081,
      lng: -73.9571,
      bio: 'Film nerd, ramen hunter, and chronic meme sender. If you quote The Office unironically we might already be best friends.',
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=400&fit=crop',
      interests: ['Movies', 'Food Exploration', 'Concerts', 'Walking', 'Photography'],
      humorArchetype: 'Pop Culture Meme Lord',
      memeDna: { tech: 55, sarcasm: 90, wholesome: 75, gaming: 45, food: 95, dating: 88 },
      verified: true,
      companionProfile: {
        enabled: true,
        bio: 'Always down for indie movie screenings, dumpling crawls, or casual neighborhood photo walks.',
        rateType: 'free',
        hourlyRate: 0,
        skills: ['Film Buff', 'Foodie Guide', 'Street Photography'],
        languages: ['English', 'Spanish'],
        availability: 'Fri–Sun',
        meetupPref: 'Groups preferred'
      }
    },
    {
      id: 'u3',
      username: 'marcus_vance',
      name: 'Marcus Vance',
      age: 28,
      gender: 'Man',
      location: 'East Village, NY',
      lat: 40.7265,
      lng: -73.9815,
      bio: 'Rock climber, amateur chef, and Mario Kart undefeated champion. Looking for activity partners & genuine vibes.',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop',
      interests: ['Sports', 'Gaming', 'Restaurants', 'Travel', 'Concerts'],
      humorArchetype: 'Wholesome Chaos',
      memeDna: { tech: 60, sarcasm: 72, wholesome: 94, gaming: 90, food: 82, dating: 65 },
      verified: true,
      companionProfile: {
        enabled: true,
        bio: 'Need a belay partner, gym spotter, or someone to co-op Elden Ring? I got you. Optional paid personal training or tour guide.',
        rateType: 'optional_paid',
        hourlyRate: 25,
        skills: ['Climbing & Fitness', 'Cooking', 'Arcade Gaming'],
        languages: ['English'],
        availability: 'Mornings & Weekends',
        meetupPref: '1:1 or Small Group'
      }
    },
    {
      id: 'u4',
      username: 'priya_sharma',
      name: 'Priya Sharma',
      age: 24,
      gender: 'Woman',
      location: 'Midtown, NY',
      lat: 40.7549,
      lng: -73.9840,
      bio: 'Data scientist who communicates exclusively in reaction GIFs and spicy food recs.',
      avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&h=400&fit=crop',
      interests: ['Coffee', 'City Exploration', 'Shopping', 'Food Exploration'],
      humorArchetype: 'Dry Sarcasm Connoisseur',
      memeDna: { tech: 88, sarcasm: 95, wholesome: 50, gaming: 60, food: 90, dating: 82 },
      verified: false,
      companionProfile: {
        enabled: false,
        bio: '',
        rateType: 'free',
        hourlyRate: 0,
        skills: [],
        languages: ['English', 'Hindi'],
        availability: 'Weekends',
        meetupPref: '1:1'
      }
    },
    {
      id: 'u5',
      username: 'leo_rivera',
      name: 'Leo Rivera',
      age: 27,
      gender: 'Man',
      location: 'Astoria, Queens',
      lat: 40.7644,
      lng: -73.9235,
      bio: 'Musician, trivia host, and dog dad. Always organizing group hangs.',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop',
      interests: ['Nightlife', 'Concerts', 'Walking', 'Gaming'],
      humorArchetype: 'Absurdist & Wholesome',
      memeDna: { tech: 45, sarcasm: 75, wholesome: 88, gaming: 80, food: 74, dating: 72 },
      verified: true,
      companionProfile: {
        enabled: true,
        bio: 'Local musician & trivia host — happy to be your wingman at events or show you hidden live music spots.',
        rateType: 'free',
        hourlyRate: 0,
        skills: ['Live Music', 'Trivia', 'City Nightlife'],
        languages: ['English', 'Spanish'],
        availability: 'Evenings',
        meetupPref: 'Groups'
      }
    }
  ];

  const memes = [
    {
      id: 'm1',
      title: 'Senior Dev Debugging',
      caption: 'Me: "It works on my machine." Docker: "Then we\'ll ship your machine."',
      imageUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&h=500&fit=crop',
      genres: ['tech', 'sarcasm'],
      tags: ['coding', 'work', 'relatable']
    },
    {
      id: 'm2',
      title: 'Iced Coffee In Winter',
      caption: 'It is 28°F outside and I am still holding an iced oat latte like my life depends on it.',
      imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600&h=500&fit=crop',
      genres: ['food', 'wholesome'],
      tags: ['coffee', 'winter', 'vibes']
    },
    {
      id: 'm3',
      title: 'Dating App Small Talk',
      caption: '"So what do you do for fun?" Me trying not to say staring at the ceiling for 4 hours.',
      imageUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&h=500&fit=crop',
      genres: ['dating', 'sarcasm'],
      tags: ['dating', 'introvert', 'honest']
    },
    {
      id: 'm4',
      title: 'Side Quest Energy',
      caption: 'Going out for "one quick drink" and ending up at a 2 AM taco truck with 4 strangers.',
      imageUrl: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=600&h=500&fit=crop',
      genres: ['food', 'wholesome'],
      tags: ['nightlife', 'tacos', 'spontaneous']
    },
    {
      id: 'm5',
      title: 'Co-op Gaming Trust',
      caption: 'I don\'t need a soulmate, I just need someone who won\'t steal my loot in co-op.',
      imageUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=600&h=500&fit=crop',
      genres: ['gaming', 'tech'],
      tags: ['gaming', 'coop', 'friendship']
    },
    {
      id: 'm6',
      title: 'Weekend Plans Cancelled',
      caption: 'That pure serotonin hit when the other person cancels plans you didn\'t want to go to either.',
      imageUrl: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?w=600&h=500&fit=crop',
      genres: ['wholesome', 'sarcasm'],
      tags: ['relatable', 'weekend', 'dogs']
    },
    {
      id: 'm7',
      title: 'Group Project Reality',
      caption: 'When you say "let\'s all hang out soon" in the group chat and someone actually drops a calendar invite.',
      imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&h=500&fit=crop',
      genres: ['wholesome', 'tech'],
      tags: ['friends', 'planning', 'groupchat']
    }
  ];

  const user_memes = [
    { id: 'um1', userId: 'u1', memeId: 'm1', reaction: 'super_schmooze', swipedAt: now.toISOString() },
    { id: 'um2', userId: 'u1', memeId: 'm2', reaction: 'like', swipedAt: now.toISOString() },
    { id: 'um3', userId: 'u2', memeId: 'm2', reaction: 'like', swipedAt: now.toISOString() },
    { id: 'um4', userId: 'u2', memeId: 'm3', reaction: 'super_schmooze', swipedAt: now.toISOString() },
    { id: 'um5', userId: 'u3', memeId: 'm5', reaction: 'super_schmooze', swipedAt: now.toISOString() },
    { id: 'um6', userId: 'u4', memeId: 'm1', reaction: 'like', swipedAt: now.toISOString() },
    { id: 'um7', userId: 'u5', memeId: 'm4', reaction: 'like', swipedAt: now.toISOString() }
  ];

  const matches = [
    {
      id: 'match1',
      user1Id: 'u1',
      user2Id: 'u2',
      humorCompatibility: 89,
      matchType: 'dating',
      sharedMemeId: 'm2',
      createdAt: now.toISOString(),
      lastMessageAt: now.toISOString()
    },
    {
      id: 'match2',
      user1Id: 'u1',
      user2Id: 'u3',
      humorCompatibility: 82,
      matchType: 'social',
      sharedMemeId: 'm5',
      createdAt: now.toISOString(),
      lastMessageAt: now.toISOString()
    }
  ];

  const messages = [
    {
      id: 'msg1',
      matchId: 'match1',
      senderId: 'u2',
      text: 'Okay but iced oat lattes in winter are non-negotiable. Also spotted that indie film screening in Williamsburg!',
      memeId: 'm2',
      createdAt: new Date(now.getTime() - 3600000).toISOString()
    },
    {
      id: 'msg2',
      matchId: 'match2',
      senderId: 'u3',
      text: 'Yo! Saw your meme DNA. Down for board games or climbing this weekend?',
      memeId: null,
      createdAt: new Date(now.getTime() - 7200000).toISOString()
    }
  ];

  const hangout_activities = [
    {
      id: 'h1',
      title: 'Specialty Coffee & Board Games',
      description: 'Grabbing pour-overs and playing Catan / Codenames at Hex & Co. Beginners totally welcome—just bring good energy and bad puns.',
      hostId: 'u2',
      category: 'Coffee',
      date: addDays(2),
      time: '15:00',
      location: 'Upper West Side, NY',
      venue: 'Hex & Co. Board Game Cafe (Public Venue)',
      isPublicVenue: true,
      lat: 40.7981,
      lng: -73.9631,
      groupSize: 5,
      budgetType: 'split',
      budgetAmount: 15,
      intent: 'group',
      requiresApproval: false,
      status: 'active',
      coverImage: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&h=450&fit=crop',
      createdAt: now.toISOString()
    },
    {
      id: 'h2',
      title: 'DUMBO Golden Hour Photo Walk',
      description: 'Casual 1-hour stroll along Brooklyn Bridge Park to practice street photography or just get great portraits for your profile.',
      hostId: 'u3',
      category: 'Photography',
      date: addDays(3),
      time: '17:30',
      location: 'DUMBO, Brooklyn',
      venue: 'Brooklyn Bridge Park Pier 1 (Public Area)',
      isPublicVenue: true,
      lat: 40.7023,
      lng: -73.9967,
      groupSize: 4,
      budgetType: 'free',
      budgetAmount: 0,
      intent: 'activity',
      requiresApproval: false,
      status: 'active',
      coverImage: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=800&h=450&fit=crop',
      createdAt: now.toISOString()
    },
    {
      id: 'h3',
      title: 'Chinatown Dumpling & Taco Crawl',
      description: 'Testing 3 legendary dumpling spots and ending with late-night tacos. Strictly platonic foodie crew!',
      hostId: 'u5',
      category: 'Food Exploration',
      date: addDays(4),
      time: '19:00',
      location: 'Chinatown, NY',
      venue: 'Columbus Park Entrance (Meetup Point)',
      isPublicVenue: true,
      lat: 40.7152,
      lng: -74.0001,
      groupSize: 6,
      budgetType: 'split',
      budgetAmount: 25,
      intent: 'group',
      requiresApproval: true,
      status: 'active',
      coverImage: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?w=800&h=450&fit=crop',
      createdAt: now.toISOString()
    },
    {
      id: 'h4',
      title: '1:1 Indie Sci-Fi Screening + Espresso',
      description: 'Have a spare ticket to an indie film at IFC Center. Looking for someone with dry humor to dissect the plot over espresso afterward.',
      hostId: 'u4',
      category: 'Movies',
      date: addDays(5),
      time: '20:00',
      location: 'Greenwich Village, NY',
      venue: 'IFC Center Lobby (Public Theater)',
      isPublicVenue: true,
      lat: 40.7311,
      lng: -74.0016,
      groupSize: 2,
      budgetType: 'host_pays',
      budgetAmount: 0,
      intent: 'dating',
      requiresApproval: true,
      status: 'active',
      coverImage: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&h=450&fit=crop',
      createdAt: now.toISOString()
    },
    {
      id: 'h5',
      title: 'SoHo Architecture & Thrift Walk',
      description: 'New to NYC or just want a local friend to wander SoHo boutiques and cast-iron architecture with? Happy to show you around.',
      hostId: 'u1',
      category: 'City Exploration',
      date: addDays(6),
      time: '14:00',
      location: 'SoHo, NY',
      venue: 'Petrosino Square (Public Plaza)',
      isPublicVenue: true,
      lat: 40.7217,
      lng: -73.9977,
      groupSize: 3,
      budgetType: 'free',
      budgetAmount: 0,
      intent: 'friend',
      requiresApproval: false,
      status: 'active',
      coverImage: 'https://images.unsplash.com/photo-1534430480872-3498386e7856?w=800&h=450&fit=crop',
      createdAt: now.toISOString()
    },
    {
      id: 'h6',
      title: 'Past Arcade Night (Completed)',
      description: 'Retro pinball and Mario Kart tournament at Barcade.',
      hostId: 'u3',
      category: 'Gaming',
      date: addDays(-5),
      time: '20:00',
      location: 'St. Marks, NY',
      venue: 'Barcade St Marks',
      isPublicVenue: true,
      lat: 40.7291,
      lng: -73.9890,
      groupSize: 4,
      budgetType: 'split',
      budgetAmount: 20,
      intent: 'group',
      requiresApproval: false,
      status: 'completed',
      coverImage: 'https://images.unsplash.com/photo-1511882150382-421056c89033?w=800&h=450&fit=crop',
      createdAt: new Date(now.getTime() - 86400000 * 7).toISOString()
    }
  ];

  const hangout_participants = [
    { id: 'hp1', activityId: 'h1', userId: 'u2', role: 'host', status: 'accepted', joinedAt: now.toISOString() },
    { id: 'hp2', activityId: 'h1', userId: 'u5', role: 'attendee', status: 'accepted', joinedAt: now.toISOString() },
    { id: 'hp3', activityId: 'h2', userId: 'u3', role: 'host', status: 'accepted', joinedAt: now.toISOString() },
    { id: 'hp4', activityId: 'h3', userId: 'u5', role: 'host', status: 'accepted', joinedAt: now.toISOString() },
    { id: 'hp5', activityId: 'h4', userId: 'u4', role: 'host', status: 'accepted', joinedAt: now.toISOString() },
    { id: 'hp6', activityId: 'h5', userId: 'u1', role: 'host', status: 'accepted', joinedAt: now.toISOString() },
    { id: 'hp7', activityId: 'h6', userId: 'u3', role: 'host', status: 'accepted', joinedAt: now.toISOString() },
    { id: 'hp8', activityId: 'h6', userId: 'u1', role: 'attendee', status: 'accepted', joinedAt: now.toISOString() }
  ];

  const hangout_invitations = [
    {
      id: 'hi1',
      activityId: 'h1',
      senderId: 'u2',
      receiverId: 'u1',
      status: 'pending',
      message: 'Hey Alex! Your meme DNA matched our board game crew. Join us at Hex & Co?',
      createdAt: now.toISOString(),
      respondedAt: null
    }
  ];

  const activity_chats = [
    {
      id: 'ac1',
      activityId: 'h1',
      senderId: 'u2',
      text: 'Welcome everyone! I reserved a table near the window for Saturday.',
      isSystem: false,
      createdAt: new Date(now.getTime() - 1800000).toISOString()
    },
    {
      id: 'ac2',
      activityId: 'h1',
      senderId: 'u5',
      text: 'Awesome, bringing Codenames just in case!',
      isSystem: false,
      createdAt: new Date(now.getTime() - 900000).toISOString()
    }
  ];

  return {
    users,
    memes,
    user_memes,
    matches,
    messages,
    hangout_activities,
    hangout_participants,
    hangout_invitations,
    activity_chats,
    blocked_users: [],
    safety_reports: [],
    saved_hangouts: []
  };
}

class Database {
  constructor(dbPath = DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
    this.lockQueue = Promise.resolve();
    this.ensureInitialized();
  }

  ensureInitialized() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.dbPath)) {
      const seed = createSeedData();
      this._writeRaw(seed);
    }
  }

  _readRaw() {
    const content = fs.readFileSync(this.dbPath, 'utf8');
    return JSON.parse(content);
  }

  _writeRaw(data) {
    const tmpPath = `${this.dbPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  read() {
    return this._readRaw();
  }

  /**
   * Executes a read-modify-write operation sequentially under a mutex lock
   * to prevent race conditions (e.g. concurrent joins exceeding capacity).
   */
  async withTransaction(fn) {
    let release;
    const prev = this.lockQueue;
    this.lockQueue = new Promise((resolve) => {
      release = resolve;
    });

    await prev;
    try {
      const data = this._readRaw();
      const result = await fn(data);
      this._writeRaw(data);
      return result;
    } finally {
      release();
    }
  }

  reset() {
    const seed = createSeedData();
    this._writeRaw(seed);
    return seed;
  }
}

module.exports = { Database, createSeedData };
