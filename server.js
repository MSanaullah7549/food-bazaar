const express = require('express');
const path = require('path');
const session = require('express-session');
const MongoDBStore = require('connect-mongodb-session')(session);
const bcrypt = require('bcrypt');
const { Sequelize, DataTypes } = require('sequelize');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/foodbazaar';
const defaultSqlFile = path.resolve(__dirname, 'db', 'foodbazaar.sqlite');
const SQL_DSN = process.env.SQL_DSN || `sqlite:${defaultSqlFile}`;

let sessionStore;
let usingMongoStore = true;
try {
  sessionStore = new MongoDBStore({
    uri: MONGO_URI,
    collection: 'sessions',
  });
  sessionStore.on('error', (error) => {
    console.error('MongoDB session store error:', error);
  });
} catch (error) {
  console.warn('Could not initialize MongoDB session store. Falling back to in-memory store.');
  usingMongoStore = false;
  sessionStore = new session.MemoryStore();
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'secret123',
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      maxAge: 1000 * 60 * 60 * 2,
    },
  })
);

const sequelize = new Sequelize(SQL_DSN, { logging: false });

const User = sequelize.define('User', {
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  passwordHash: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
});

const Product = sequelize.define('Product', {
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  price: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  image: {
    type: DataTypes.STRING,
    allowNull: false,
  },
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
}

app.get('/', async (req, res) => {
  const products = await Product.findAll();
  res.render('index', { user: req.session.user, products });
});

app.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('login', { error: null });
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ where: { email } });
  if (!user) {
    return res.render('login', { error: 'Invalid email or password.' });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.render('login', { error: 'Invalid email or password.' });
  }

  req.session.user = { id: user.id, email: user.email, name: user.name };
  res.redirect('/');
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

app.get('/register', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('register', { error: null });
});

app.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) {
    return res.render('register', { error: 'All fields are required and password must be at least 6 characters.' });
  }

  const existing = await User.findOne({ where: { email } });
  if (existing) {
    return res.render('register', { error: 'Email already registered.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });
  req.session.user = { id: user.id, email: user.email, name: user.name };
  res.redirect('/');
});

app.get('/cart', requireAuth, (req, res) => {
  const cart = req.session.cart || [];
  res.render('cart', { user: req.session.user, cart });
});

app.post('/cart/add', requireAuth, async (req, res) => {
  const { id } = req.body;
  if (!req.session.cart) req.session.cart = [];
  req.session.cart.push(id);
  res.redirect('/');
});

app.get('/checkout', requireAuth, (req, res) => {
  const cart = req.session.cart || [];
  res.render('checkout', { user: req.session.user, cart });
});

async function initialize() {
  try {
    await sequelize.sync({ alter: true });

    const count = await Product.count();
    if (count === 0) {
      await Product.bulkCreate([
        { title: 'Fresh Mango', description: 'Sweet and juicy mangoes.', price: 2.99, image: '/images/mango.jpg' },
        { title: 'Organic Apples', description: 'Crisp apples from local farms.', price: 3.99, image: '/images/apples.jpg' },
        { title: 'Herbal Tea', description: 'Relaxing blend of herbs.', price: 5.49, image: '/images/tea.jpg' },
      ]);
    }

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Initialization error', err);
    process.exit(1);
  }
}

initialize();
