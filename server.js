const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config();

const pool = require('./db');
const config = require('./config');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'demo_exam_secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 4
  }
}));

function requireUser(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ message: 'Необходимо войти как пользователь' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.admin) {
    return res.status(401).json({ message: 'Необходимо войти как администратор' });
  }
  next();
}

function validateLogin(login) {
  return new RegExp(config.validation.loginRegex).test(login || '');
}

function validatePhone(phone) {
  // Допускает +7(999)-999-99-99, +79999999999, 89999999999.
  return /^(\+7\(\d{3}\)-\d{3}-\d{2}-\d{2}|\+7\d{10}|8\d{10})$/.test(phone || '');
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '');
}

function publicUser(user) {
  return {
    id: user.id,
    login: user.login,
    fullName: user.full_name,
    phone: user.phone,
    email: user.email
  };
}

function allowedStatuses() {
  return Object.values(config.statuses);
}

app.get('/api/options', (req, res) => {
  res.json({
    appName: config.appName,
    appSubtitle: config.appSubtitle,
    entityName: config.entityName,
    entityNamePlural: config.entityNamePlural,
    actionName: config.actionName,
    statuses: config.statuses,
    courses: config.courses,
    paymentMethods: config.paymentMethods,
    validation: {
      loginMessage: config.validation.loginMessage,
      passwordMessage: config.validation.passwordMessage,
      passwordMinLength: config.validation.passwordMinLength
    }
  });
});

app.get('/api/me', (req, res) => {
  res.json({
    user: req.session.user || null,
    admin: req.session.admin || false
  });
});

app.post('/api/register', async (req, res) => {
  try {
    const { login, password, fullName, phone, email } = req.body;

    if (!login || !password || !fullName || !phone || !email) {
      return res.status(400).json({ message: 'Заполните все обязательные поля' });
    }

    if (!validateLogin(login)) {
      return res.status(400).json({ message: config.validation.loginMessage });
    }

    if (String(password).length < config.validation.passwordMinLength) {
      return res.status(400).json({ message: config.validation.passwordMessage });
    }

    if (!validatePhone(phone)) {
      return res.status(400).json({ message: 'Телефон должен быть в формате +7(XXX)-XXX-XX-XX, +7XXXXXXXXXX или 8XXXXXXXXXX' });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({ message: 'Введите корректный e-mail' });
    }

    const exists = await pool.query('SELECT id FROM users WHERE login = $1', [login]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ message: 'Пользователь с таким логином уже существует' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (login, password_hash, full_name, phone, email)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, login, full_name, phone, email`,
      [login, passwordHash, fullName, phone, email]
    );

    req.session.user = publicUser(result.rows[0]);
    res.status(201).json({ message: 'Регистрация прошла успешно', user: req.session.user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Ошибка регистрации' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { login, password } = req.body;

    const result = await pool.query('SELECT * FROM users WHERE login = $1', [login]);
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Неверный логин или пароль' });
    }

    const user = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Неверный логин или пароль' });
    }

    req.session.user = publicUser(user);
    req.session.admin = false;
    res.json({ message: 'Вход выполнен', user: req.session.user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Ошибка авторизации' });
  }
});

app.post('/api/admin/login', (req, res) => {
  const { login, password } = req.body;

  if (login === config.adminLogin && password === config.adminPassword) {
    req.session.admin = true;
    req.session.user = null;
    return res.json({ message: 'Вход администратора выполнен' });
  }

  res.status(401).json({ message: 'Неверный логин или пароль администратора' });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'Вы вышли из системы' });
  });
});

app.post('/api/applications', requireUser, async (req, res) => {
  try {
    const { course, startDate, paymentMethod } = req.body;

    if (!course || !startDate || !paymentMethod) {
      return res.status(400).json({ message: 'Заполните все поля заявки' });
    }

    if (!config.courses.includes(course)) {
      return res.status(400).json({ message: 'Выберите курс из списка' });
    }

    if (!config.paymentMethods.includes(paymentMethod)) {
      return res.status(400).json({ message: 'Выберите способ оплаты из списка' });
    }

    const result = await pool.query(
      `INSERT INTO applications (user_id, course, start_date, payment_method, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.session.user.id, course, startDate, paymentMethod, config.statuses.new]
    );

    res.status(201).json({ message: 'Заявка создана и отправлена администратору', application: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Ошибка создания заявки' });
  }
});

app.get('/api/my/applications', requireUser, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
          a.id,
          a.course,
          a.start_date,
          a.payment_method,
          a.status,
          a.admin_comment,
          a.created_at,
          r.rating,
          r.text AS review_text
       FROM applications a
       LEFT JOIN reviews r ON r.application_id = a.id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC`,
      [req.session.user.id]
    );

    res.json({ applications: result.rows, doneStatus: config.statuses.done });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Ошибка загрузки заявок' });
  }
});

app.post('/api/reviews', requireUser, async (req, res) => {
  try {
    const { applicationId, rating, text } = req.body;
    const parsedRating = Number(rating);

    if (!applicationId || !text || parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({ message: 'Заполните отзыв и поставьте оценку от 1 до 5' });
    }

    const appResult = await pool.query(
      `SELECT id, status FROM applications WHERE id = $1 AND user_id = $2`,
      [applicationId, req.session.user.id]
    );

    if (appResult.rows.length === 0) {
      return res.status(404).json({ message: 'Заявка не найдена' });
    }

    if (appResult.rows[0].status !== config.statuses.done) {
      return res.status(403).json({ message: 'Отзыв можно оставить только после завершения обучения' });
    }

    await pool.query(
      `INSERT INTO reviews (application_id, user_id, rating, text)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (application_id)
       DO UPDATE SET rating = EXCLUDED.rating, text = EXCLUDED.text`,
      [applicationId, req.session.user.id, parsedRating, text]
    );

    res.json({ message: 'Отзыв сохранен' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Ошибка сохранения отзыва' });
  }
});

app.get('/api/admin/applications', requireAdmin, async (req, res) => {
  try {
    const status = req.query.status || '';
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.min(Math.max(Number(req.query.limit || 5), 1), 20);
    const offset = (page - 1) * limit;

    const sortMap = {
      created_desc: 'a.created_at DESC',
      created_asc: 'a.created_at ASC',
      date_desc: 'a.start_date DESC',
      date_asc: 'a.start_date ASC',
      course_asc: 'a.course ASC',
      status_asc: 'a.status ASC'
    };
    const sort = sortMap[req.query.sort] || sortMap.created_desc;

    const params = [];
    let where = '';

    if (status) {
      params.push(status);
      where = `WHERE a.status = $${params.length}`;
    }

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM applications a ${where}`,
      params
    );

    params.push(limit, offset);

    const result = await pool.query(
      `SELECT
          a.id,
          a.course,
          a.start_date,
          a.payment_method,
          a.status,
          a.admin_comment,
          a.created_at,
          u.full_name,
          u.login,
          u.phone,
          u.email
       FROM applications a
       JOIN users u ON u.id = a.user_id
       ${where}
       ORDER BY ${sort}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      applications: result.rows,
      total: countResult.rows[0].total,
      page,
      limit,
      statuses: allowedStatuses()
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Ошибка загрузки заявок администратора' });
  }
});

app.patch('/api/admin/applications/:id', requireAdmin, async (req, res) => {
  try {
    const { status, adminComment } = req.body;

    if (!allowedStatuses().includes(status)) {
      return res.status(400).json({ message: 'Некорректный статус заявки' });
    }

    const result = await pool.query(
      `UPDATE applications
       SET status = $1, admin_comment = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [status, adminComment || '', req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Заявка не найдена' });
    }

    res.json({ message: 'Заявка обновлена', application: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Ошибка обновления заявки' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server started: http://localhost:${PORT}`);
});
