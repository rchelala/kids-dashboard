// Verse of the day. One per day, cycling through the list.
//
// Text is from the World English Bible (public domain). Where it writes God's
// name as "Yahweh", it's shown as "the LORD", as most Bibles do.
// `explain` is written for a 9-year-old: short, plain words, tied to everyday life.
// Add, remove or reword entries freely — the order doesn't matter.

export const VERSES = [
  {
    ref: 'Genesis 1:1',
    text: 'In the beginning, God created the heavens and the earth.',
    explain: 'Before anything else existed, God made everything — the sky, the stars, the oceans, and the whole world. Everything you see started with Him.',
  },
  {
    ref: 'Psalm 23:1',
    text: 'The LORD is my shepherd; I shall lack nothing.',
    explain: 'A shepherd takes care of his sheep, keeps them safe and makes sure they have food. God takes care of you the same way, so you have everything you really need.',
  },
  {
    ref: 'Psalm 56:3',
    text: 'When I am afraid, I will put my trust in you.',
    explain: 'Everybody feels scared sometimes, even grown-ups. When you feel afraid, you can remember that God is with you and talk to Him about it.',
  },
  {
    ref: 'Psalm 118:24',
    text: 'This is the day that the LORD has made. We will rejoice and be glad in it!',
    explain: 'Today is a gift from God. Even ordinary days are worth being happy about, so look for the good things in today.',
  },
  {
    ref: 'Psalm 119:105',
    text: 'Your word is a lamp to my feet, and a light for my path.',
    explain: 'A flashlight helps you see where to walk in the dark. The Bible is like that — it helps you know the right way to go when you have to make choices.',
  },
  {
    ref: 'Psalm 139:14',
    text: 'I will give thanks to you, for I am fearfully and wonderfully made.',
    explain: 'God made you on purpose, and He did an amazing job. There is nobody else exactly like you, and that is a good thing.',
  },
  {
    ref: 'Psalm 46:1',
    text: 'God is our refuge and strength, a very present help in trouble.',
    explain: 'A refuge is a safe place to hide, like a fort. When things go wrong, God is your safe place, and He is always close by to help.',
  },
  {
    ref: 'Psalm 136:1',
    text: 'Give thanks to the LORD, for he is good; for his loving kindness endures forever.',
    explain: 'God is good, and His love never runs out — not tomorrow, not ever. That is a great reason to say thank you.',
  },
  {
    ref: 'Psalm 4:8',
    text: 'In peace I will both lay myself down and sleep, for you, LORD alone, make me live in safety.',
    explain: 'You can go to sleep without worrying, because God is watching over you all night long.',
  },
  {
    ref: 'Proverbs 3:5',
    text: "Trust in the LORD with all your heart, and don't lean on your own understanding.",
    explain: "You don't have to figure everything out by yourself. When something is confusing, you can trust that God knows what's best.",
  },
  {
    ref: 'Proverbs 17:17',
    text: 'A friend loves at all times; and a brother is born for adversity.',
    explain: 'A real friend sticks with you on good days and bad days. Family is there to help most of all when things are hard. Try to be that kind of friend.',
  },
  {
    ref: 'Proverbs 15:1',
    text: 'A gentle answer turns away wrath, but a harsh word stirs up anger.',
    explain: 'When someone is upset, answering in a calm, kind voice helps them calm down. Yelling back only makes the fight bigger.',
  },
  {
    ref: 'Proverbs 16:3',
    text: 'Commit your deeds to the LORD, and your plans shall succeed.',
    explain: "When you start something — homework, a game, a project — you can ask God to help you with it. He cares about what you're doing.",
  },
  {
    ref: 'Proverbs 20:11',
    text: 'Even a child makes himself known by his doings, whether his work is pure, and whether it is right.',
    explain: "People can tell what kind of person you are by what you do, even when you're a kid. Doing your chores well and being honest shows who you are.",
  },
  {
    ref: 'Proverbs 6:6',
    text: 'Go to the ant, you sluggard. Consider her ways, and be wise.',
    explain: 'A "sluggard" is someone who is lazy. Ants are tiny, but they work hard without anyone making them. We can learn from them!',
  },
  {
    ref: 'Isaiah 41:10',
    text: "Don't you be afraid, for I am with you. Don't be dismayed, for I am your God. I will strengthen you. Yes, I will help you.",
    explain: "God is promising that He's right there with you. When you feel weak or worried, He will give you strength and help you.",
  },
  {
    ref: 'Jeremiah 29:11',
    text: '"For I know the thoughts that I think toward you," says the LORD, "thoughts of peace, and not of evil, to give you hope and a future."',
    explain: 'God thinks about you, and His plans for you are good. You can feel hopeful about what is coming next in your life.',
  },
  {
    ref: 'Joshua 1:9',
    text: "Be strong and courageous. Don't be afraid. Don't be dismayed, for the LORD your God is with you wherever you go.",
    explain: 'Being brave doesn\'t mean you never feel scared. It means you keep going, because God goes with you everywhere — to school, to bed, anywhere.',
  },
  {
    ref: 'Lamentations 3:22-23',
    text: "His compassion doesn't fail. They are new every morning. Great is your faithfulness.",
    explain: "Even if yesterday was a bad day, God's kindness starts fresh every single morning. Every day is a new start.",
  },
  {
    ref: 'Exodus 20:12',
    text: 'Honor your father and your mother.',
    explain: 'To honor your parents means to respect them, listen to them, and treat them kindly. This is one of the Ten Commandments.',
  },
  {
    ref: 'Micah 6:8',
    text: 'What does the LORD require of you, but to act justly, to love mercy, and to walk humbly with your God?',
    explain: 'God wants three things: be fair to people, be kind and forgiving, and don\'t act like you\'re better than everyone else.',
  },
  {
    ref: 'Matthew 5:14',
    text: "You are the light of the world. A city located on a hill can't be hidden.",
    explain: 'Jesus says you can be like a light that helps others. When you are kind and good, people notice it, like lights on a hill at night.',
  },
  {
    ref: 'Matthew 5:16',
    text: 'Let your light shine before men, that they may see your good works, and glorify your Father who is in heaven.',
    explain: "When you do good things, like helping or sharing, it shows other people what God is like. Don't hide your kindness!",
  },
  {
    ref: 'Matthew 6:34',
    text: "Therefore don't be anxious for tomorrow, for tomorrow will be anxious for itself.",
    explain: "You don't have to worry about tomorrow today. Take things one day at a time, and trust God with the rest.",
  },
  {
    ref: 'Matthew 7:12',
    text: 'Whatever you desire for men to do to you, you shall also do to them.',
    explain: 'This is called the Golden Rule. Treat other people the way you want them to treat you.',
  },
  {
    ref: 'Matthew 19:26',
    text: 'With men this is impossible, but with God all things are possible.',
    explain: "Some things are too hard for people to do alone. But nothing is too hard for God.",
  },
  {
    ref: 'Matthew 28:20',
    text: 'Behold, I am with you always, even to the end of the age.',
    explain: 'Jesus promised He would always be with us. You are never really alone — not ever.',
  },
  {
    ref: 'Mark 12:31',
    text: 'You shall love your neighbor as yourself.',
    explain: "Your \"neighbor\" isn't just the people next door — it's everyone. Care about other people as much as you care about yourself.",
  },
  {
    ref: 'Luke 6:31',
    text: 'As you would like people to do to you, do exactly so to them.',
    explain: 'If you want people to share with you, share with them. If you want people to be nice to you, be nice to them first.',
  },
  {
    ref: 'John 3:16',
    text: 'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.',
    explain: 'God loves everyone so much that He sent Jesus. Anyone who believes in Jesus gets to live with God forever.',
  },
  {
    ref: 'John 13:34',
    text: 'A new commandment I give to you, that you love one another. Just as I have loved you, you also love one another.',
    explain: 'Jesus loved people even when they made mistakes. He asks us to love each other that same way.',
  },
  {
    ref: 'John 14:27',
    text: "Peace I leave with you. My peace I give to you. Don't let your heart be troubled, neither let it be fearful.",
    explain: "Jesus gives a calm, peaceful feeling inside, even when things around you are crazy. You don't have to let worry take over.",
  },
  {
    ref: 'Romans 8:28',
    text: 'We know that all things work together for good for those who love God.',
    explain: 'Even when something bad happens, God can use it to bring something good later. He is working things out, even when we can\'t see it.',
  },
  {
    ref: 'Romans 12:21',
    text: "Don't be overcome by evil, but overcome evil with good.",
    explain: "If someone is mean to you, don't be mean back. Being kind is the way to win.",
  },
  {
    ref: '1 Corinthians 13:4',
    text: "Love is patient and is kind. Love doesn't envy. Love doesn't brag, is not proud.",
    explain: "Real love waits its turn, is nice to people, isn't jealous, and doesn't show off. That's how to love your family and friends.",
  },
  {
    ref: '1 Corinthians 10:31',
    text: 'Whether therefore you eat, or drink, or whatever you do, do all to the glory of God.',
    explain: 'Everything you do — eating, playing, even chores — can be done in a way that makes God happy, by doing it well and with a good attitude.',
  },
  {
    ref: '2 Corinthians 9:7',
    text: 'God loves a cheerful giver.',
    explain: "When you share or give something, do it with a happy heart, not a grumpy one. God loves it when you're glad to give.",
  },
  {
    ref: 'Galatians 6:9',
    text: "Let's not be weary in doing good, for we will reap in due season, if we don't give up.",
    explain: "Sometimes doing the right thing feels like it doesn't matter. Keep going! Good things grow from it, like a plant that takes time.",
  },
  {
    ref: 'Ephesians 4:32',
    text: 'And be kind to one another, tender hearted, forgiving each other, just as God also in Christ forgave you.',
    explain: 'Be kind, care about how others feel, and forgive people when they mess up — just like God forgives you.',
  },
  {
    ref: 'Ephesians 6:1',
    text: 'Children, obey your parents in the Lord, for this is right.',
    explain: 'Listening to your mom and dad is the right thing to do. They love you and want what is best for you.',
  },
  {
    ref: 'Philippians 4:6',
    text: 'In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God.',
    explain: 'Instead of worrying, tell God about it. You can pray about anything — big or small — and thank Him too.',
  },
  {
    ref: 'Philippians 4:13',
    text: 'I can do all things through Christ, who strengthens me.',
    explain: "When something feels too hard, you don't have to do it all on your own strength. Jesus helps you keep going.",
  },
  {
    ref: 'Colossians 3:23',
    text: 'And whatever you do, work heartily, as for the Lord, and not for men.',
    explain: 'Do your best at everything, even when nobody is watching — like you\'re doing it for God. That includes your chores!',
  },
  {
    ref: '1 Thessalonians 5:18',
    text: 'In everything give thanks, for this is the will of God in Christ Jesus toward you.',
    explain: "Try to find something to be thankful for every day, even on hard days. There's always something!",
  },
  {
    ref: '1 Timothy 4:12',
    text: 'Let no man despise your youth; but be an example to those who believe, in word, in your way of life, in love, in spirit, in faith, and in purity.',
    explain: "You don't have to be a grown-up to be a good example. Kids can show others how to be kind, honest, and loving.",
  },
  {
    ref: 'Hebrews 13:5',
    text: 'I will in no way leave you, neither will I in any way forsake you.',
    explain: 'God promises He will never leave you or give up on you. Not when you make mistakes, not ever.',
  },
  {
    ref: 'James 1:19',
    text: 'Let every man be swift to hear, slow to speak, and slow to anger.',
    explain: 'Listen first, think before you talk, and try not to get mad quickly. That helps you get along with everyone.',
  },
  {
    ref: '1 Peter 5:7',
    text: 'Casting all your worries on him, because he cares for you.',
    explain: 'Imagine handing your worries to God like dropping a heavy backpack. He cares about you and wants to carry them for you.',
  },
  {
    ref: '1 John 4:19',
    text: 'We love him, because he first loved us.',
    explain: 'God loved you first, before you ever did anything. Our love for God and others is our way of loving Him back.',
  },
  {
    ref: '1 John 4:7',
    text: "Beloved, let's love one another, for love is of God.",
    explain: 'Love comes from God. When we love other people, we are showing a little bit of what God is like.',
  },
]

// Same verse all day; changes at local midnight.
export function verseForDate(date = new Date()) {
  const dayNumber = Math.floor(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86400000)
  return VERSES[dayNumber % VERSES.length]
}
