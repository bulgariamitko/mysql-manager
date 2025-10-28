# MySQL Manager - Developer Setup Guide

A professional Electron-based MySQL database management application with advanced features for viewing, editing, and managing multiple databases.

## 📋 Table of Contents

- [Prerequisites](#-prerequisites)
- [Installation](#-installation)
- [Database Configuration](#-database-configuration)
- [Running the Application](#-running-the-application)
- [Building for Production](#-building-for-production)
- [Features](#-features)
- [Troubleshooting](#-troubleshooting)

---

## 🔧 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher) - [Download](https://nodejs.org/)
- **npm** (comes with Node.js)
- **MySQL databases** accessible via localhost (typically through SSH tunnels)

---

## 📦 Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/mysql-manager.git
   cd mysql-manager
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

   This will install all required packages including:
   - Electron
   - React
   - AG Grid (data grid)
   - Monaco Editor (SQL editor)
   - MySQL2 (database client)
   - And other dependencies

---

## 🗄️ Database Configuration

### Step 1: Create Environment File

Copy the example environment file:

```bash
cp .env.example .env
```

### Step 2: Configure Your Databases

Edit the `.env` file and configure your databases. The application supports up to 10 databases (DB1 through DB10).

**Configuration Format:**

```env
# Database 1
DB1_NAME=Production          # Display name in the app
DB1_HOST=127.0.0.1          # Database host (usually localhost for SSH tunnels)
DB1_PORT=3306               # Database port
DB1_USER=your_username      # MySQL username
DB1_PASSWORD=your_password  # MySQL password
DB1_DATABASE=your_database  # Database name

# Database 2
DB2_NAME=Staging
DB2_HOST=127.0.0.1
DB2_PORT=3307
DB2_USER=your_username
DB2_PASSWORD=your_password
DB2_DATABASE=your_database

# Add more databases as needed (DB3, DB4, etc.)
```

### Example Configuration

```env
# Example: Three databases via SSH tunnels
DB1_NAME=Production
DB1_HOST=127.0.0.1
DB1_PORT=3307
DB1_USER=prod_user
DB1_PASSWORD=secure_password_123
DB1_DATABASE=production_db

DB2_NAME=Staging
DB2_HOST=127.0.0.1
DB2_PORT=3308
DB2_USER=stage_user
DB2_PASSWORD=staging_pass_456
DB2_DATABASE=staging_db

DB3_NAME=Development
DB3_HOST=127.0.0.1
DB3_PORT=3309
DB3_USER=dev_user
DB3_PASSWORD=dev_pass_789
DB3_DATABASE=development_db
```

### Important Notes

- **Only configured databases will appear** - If you only configure DB1 and DB2, only those two will show up in the app
- **SSH Tunnels** - If your databases are remote, set up SSH tunnels first:
  ```bash
  ssh -L 3307:localhost:3306 user@remote-server.com
  ```
- **Security** - NEVER commit the `.env` file to version control (it's already in `.gitignore`)

---

## 🚀 Running the Application

### Development Mode

Start the application in development mode with hot reload:

```bash
npm run dev
```

This will:
1. Start the Vite development server (React UI)
2. Launch the Electron application
3. Open DevTools automatically
4. Enable hot module replacement (changes reload automatically)

### What You Should See

When the app starts successfully, you'll see:
```
✓ Vite dev server started at http://localhost:5173
✓ Electron app launched
✓ DevTools listening on ws://127.0.0.1:9222
✓ Testing database connections...
  ✅ DB1 (Production) - Connected
  ✅ DB2 (Staging) - Connected
  ❌ DB3 (Development) - Connection failed
```

---

## 🏗️ Building for Production

### Build the Application

```bash
npm run build
```

This creates:
- Optimized React bundle in `dist/`
- Packaged Electron app in `release/`

### Build for macOS Only

```bash
npm run build:mac
```

Creates a `.dmg` installer and `.app` bundle for macOS.

---

## ✨ Features

### Core Features

- **Multi-Database Support** - Connect to multiple MySQL databases simultaneously
- **Advanced SQL Editor** - Monaco Editor with syntax highlighting, autocomplete, and IntelliSense
- **Data Grid** - AG Grid with inline editing, sorting, filtering, and pagination
- **Schema Explorer** - Browse tables, views, procedures, functions, and triggers
- **Auto-Refresh** - Automatically refresh query results at configurable intervals
- **Dark/Light Mode** - Automatic theme switching based on system preference

### Query Editor Features

- SQL syntax highlighting
- Table and column autocomplete
- Execute entire query or selected text
- Query history tracking
- Multi-tab support (planned)

### Data Grid Features

- Inline cell editing
- Add/delete rows
- Column filtering and sorting
- Copy data (selected rows or all)
- Export to JSON, CSV, XLSX
- Virtual scrolling for large datasets

### Schema Explorer Features

- View all tables with row counts
- Browse table structure
- View indexes and foreign keys
- Context menu for common operations
- Quick table data preview

---

## 🐛 Troubleshooting

### Database Connection Issues

**Problem:** ❌ Connection failed errors

**Solutions:**
1. Verify SSH tunnels are running:
   ```bash
   ps aux | grep ssh
   ```

2. Test database connection manually:
   ```bash
   mysql -h 127.0.0.1 -P 3307 -u your_user -p
   ```

3. Check `.env` file for typos in credentials

4. Ensure the database port is not already in use:
   ```bash
   lsof -i :3307
   ```

### App Won't Start

**Problem:** Electron app doesn't launch

**Solutions:**
1. Clear node_modules and reinstall:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

2. Check Node.js version:
   ```bash
   node --version  # Should be v18+
   ```

3. Look for errors in terminal output

### Port Already in Use

**Problem:** `Error: listen EADDRINUSE: address already in use :::5173`

**Solutions:**
1. Kill the process using port 5173:
   ```bash
   lsof -ti:5173 | xargs kill -9
   ```

2. Or change the Vite port in `vite.config.js`

### Monaco Editor CSP Errors

**Problem:** Console errors about Content Security Policy

**Solution:** The CSP is already configured in `src/main/index.js`. If you see errors, check that `cdn.jsdelivr.net` is allowed.

### Data Not Refreshing

**Problem:** Changes in database don't appear in the app

**Solutions:**
1. Use the auto-refresh feature (set interval in Results grid)
2. Re-run your query manually
3. Check if auto-refresh is paused due to unsaved edits

---

## 📝 Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DB{N}_NAME` | Yes | - | Display name for database |
| `DB{N}_HOST` | No | 127.0.0.1 | Database host |
| `DB{N}_PORT` | No | 3306 | Database port |
| `DB{N}_USER` | No | root | MySQL username |
| `DB{N}_PASSWORD` | No | (empty) | MySQL password |
| `DB{N}_DATABASE` | No | Same as NAME | Database name |

**Note:** `{N}` can be 1 through 10 (DB1, DB2, DB3, etc.)

---

## 🔐 Security Best Practices

1. **Never commit `.env` files** - Always use `.env.example` for documentation
2. **Use SSH tunnels** for remote database access instead of exposing ports
3. **Rotate credentials regularly** - Especially for production databases
4. **Limit database permissions** - Create read-only users when possible
5. **Use strong passwords** - Minimum 16 characters with mixed case, numbers, and symbols

---

## 🤝 Contributing

If you're contributing to this project:

1. Create a feature branch: `git checkout -b feature/amazing-feature`
2. Make your changes
3. Test thoroughly
4. Commit: `git commit -m 'Add amazing feature'`
5. Push: `git push origin feature/amazing-feature`
6. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License.

---

## 🆘 Getting Help

If you encounter issues:

1. Check this troubleshooting guide
2. Search existing GitHub issues
3. Create a new issue with:
   - Environment details (OS, Node version)
   - Error messages
   - Steps to reproduce

---

## 🎯 Quick Start Checklist

- [ ] Node.js v18+ installed
- [ ] Repository cloned
- [ ] Dependencies installed (`npm install`)
- [ ] `.env` file created and configured
- [ ] SSH tunnels running (if needed)
- [ ] Database connections tested
- [ ] Application started (`npm run dev`)

**Happy Database Managing!** 🚀
