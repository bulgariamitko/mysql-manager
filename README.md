# MCP MySQL Server Setup & Configuration Guide

Complete guide for installing, configuring, and managing MCP MySQL servers in Claude Code with SSH tunnels.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation Methods](#installation-methods)
3. [SSH Tunnel Setup](#ssh-tunnel-setup)
4. [Configuration Types](#configuration-types)
5. [Moving MCP Between Configurations](#moving-mcp-between-configurations)
6. [Testing & Verification](#testing--verification)
7. [Command Reference](#command-reference)
8. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Software

```bash
# Check if Node.js is installed
node --version

# Check if npm is installed
npm --version

# Check if Claude Code is installed
claude --version

# Check if Python 3 is installed (for configuration scripts)
python3 --version
```

### Install MCP MySQL Package

```bash
npm install -g @bulgariamitko/mcp-server-mysql-write
```

### Find Installation Path

```bash
# Find npm global path
npm list -g @bulgariamitko/mcp-server-mysql-write

# Or get global node_modules directory
npm root -g
```

---

## Installation Methods

### Method 1: Global Installation (Available Everywhere)

Global MCP servers are accessible from **all projects and directories**.

#### Step 1: Edit Claude Code Configuration

```bash
# Open configuration file
nano ~/.claude.json
# OR
code ~/.claude.json
```

#### Step 2: Add Global MCP Server

```json
{
  "mcpServers": {
    "my-database": {
      "type": "stdio",
      "command": "node",
      "args": [
        "/Users/YOUR_USERNAME/.nvm/versions/node/v22.11.0/lib/node_modules/@bulgariamitko/mcp-server-mysql-write/dist/index.js"
      ],
      "env": {
        "MYSQL_HOST": "127.0.0.1",
        "MYSQL_PORT": "3306",
        "MYSQL_USER": "your_username",
        "MYSQL_PASS": "your_password",
        "MYSQL_DB": "your_database",
        "ALLOW_INSERT_OPERATION": "true",
        "ALLOW_UPDATE_OPERATION": "true",
        "ALLOW_DELETE_OPERATION": "true",
        "ALLOW_DDL_OPERATION": "true",
        "MYSQL_DISABLE_READ_ONLY_TRANSACTIONS": "true"
      }
    }
  }
}
```

#### Step 3: Test Global Configuration

```bash
# Check MCP server status from any directory
claude mcp list

# Should show: my-database ✓ Connected
```

---

### Method 2: Project-Specific Installation (Available in Specific Directory Only)

Project-specific MCP servers only appear when working in the designated directory.

**Benefits:**
- ✅ Server only appears in specific project directory
- ✅ Reduces clutter in global MCP server list
- ✅ Keeps project-specific credentials isolated
- ✅ Prevents accidental use of wrong database

#### Step 1: Get Your Project Path

```bash
cd /path/to/your/project
pwd  # Copy this exact output
```

#### Step 2: Add Project-Specific Configuration

```json
{
  "projects": {
    "/Users/YOUR_USERNAME/my-awesome-project": {
      "mcpServers": {
        "project-database": {
          "type": "stdio",
          "command": "node",
          "args": [
            "/Users/YOUR_USERNAME/.nvm/versions/node/v22.11.0/lib/node_modules/@bulgariamitko/mcp-server-mysql-write/dist/index.js"
          ],
          "env": {
            "MYSQL_HOST": "127.0.0.1",
            "MYSQL_PORT": "3306",
            "MYSQL_USER": "project_user",
            "MYSQL_PASS": "project_password",
            "MYSQL_DB": "project_database",
            "ALLOW_INSERT_OPERATION": "true",
            "ALLOW_UPDATE_OPERATION": "true",
            "ALLOW_DELETE_OPERATION": "true",
            "ALLOW_DDL_OPERATION": "true",
            "MYSQL_DISABLE_READ_ONLY_TRANSACTIONS": "true"
          }
        }
      }
    }
  }
}
```

#### Step 3: Test Project-Specific Configuration

```bash
# Outside project directory
cd ~
claude mcp list
# Should show: No project-specific servers

# Inside project directory
cd ~/my-awesome-project
claude mcp list
# Should show: project-database ✓ Connected
```

---

## SSH Tunnel Setup

For connecting to remote MySQL databases securely.

### Basic SSH Tunnel

```bash
# Start SSH tunnel in foreground
ssh -L LOCAL_PORT:localhost:3306 username@remote-server.com

# Example with custom port
ssh -L 3308:localhost:3306 user@myserver.com

# Background SSH tunnel (recommended)
ssh -L 3308:localhost:3306 -f -N user@myserver.com
```

### Test SSH Tunnel

```bash
# Check if tunnel is active
netstat -an | grep 3308

# Or check with lsof
lsof -i :3308

# Test MySQL connection through tunnel
mysql -h 127.0.0.1 -P 3308 -u username -p
```

### Update MCP Configuration for SSH Tunnel

```json
{
  "env": {
    "MYSQL_HOST": "127.0.0.1",
    "MYSQL_PORT": "3308",  // ← Your SSH tunnel port
    "MYSQL_USER": "username",
    "MYSQL_PASS": "password",
    "MYSQL_DB": "database_name"
  }
}
```

### Automated Tunnel Management

For this project, SSH tunnels and menu bar app are managed by a single script:

```bash
# Initialize everything (tunnels + menu app) - RECOMMENDED
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh init

# Check status of tunnels and menu app
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh status

# Start all tunnels only
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh start

# Stop everything
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh shutdown

# Restart tunnels
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh restart

# Start menu bar app only
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh menu start

# Show all commands
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh help
```

---

## Configuration Types

### Understanding Configuration Structure

Claude Code stores MCP configurations in `~/.claude.json` with two types:

#### 1. Global Configuration
Available in **all projects** and directories.

```json
{
  "mcpServers": {
    "chrome-devtools": { ... },
    "global-mysql": { ... }
  }
}
```

#### 2. Project-Specific Configuration
Available **only in specific directories**.

```json
{
  "projects": {
    "/Users/username/project1": {
      "mcpServers": {
        "project1-db": { ... }
      }
    },
    "/Users/username/project2": {
      "mcpServers": {
        "project2-db": { ... }
      }
    }
  }
}
```

---

## Moving MCP Between Configurations

### Always Backup First!

```bash
cp ~/.claude.json ~/.claude.json.backup_$(date +%Y%m%d_%H%M%S)
```

### Check Current Configuration

```bash
python3 << 'EOF'
import json
import os

config_path = os.path.expanduser('~/.claude.json')
with open(config_path, 'r') as f:
    config = json.load(f)

# Check global mcpServers
print("=== GLOBAL MCP SERVERS ===")
if 'mcpServers' in config:
    for server_name in config['mcpServers'].keys():
        print(f"  ✓ {server_name}")
else:
    print("  (none)")

# Check project-specific MCP servers
print("\n=== PROJECT-SPECIFIC MCP SERVERS ===")
if 'projects' in config:
    for project_path, project_config in config['projects'].items():
        if 'mcpServers' in project_config and project_config['mcpServers']:
            print(f"\n📁 {project_path}")
            for server_name in project_config['mcpServers'].keys():
                print(f"    ✓ {server_name}")
EOF
```

### Move from Global to Project-Specific

```bash
python3 << 'EOF'
import json
import os

# Configuration
MCP_NAME = 'firebase'  # Change this to your MCP server name
TARGET_PROJECT = '/Users/username/path/to/project'  # Change to your project path

# Read config
config_path = os.path.expanduser('~/.claude.json')
with open(config_path, 'r') as f:
    config = json.load(f)

# Get the MCP config from global
mcp_config = None
if 'mcpServers' in config and MCP_NAME in config['mcpServers']:
    mcp_config = config['mcpServers'][MCP_NAME]
    print(f"✓ Found {MCP_NAME} in global config")
else:
    print(f"✗ {MCP_NAME} not found in global config")
    exit(1)

# Remove from global
del config['mcpServers'][MCP_NAME]
print(f"✓ Removed {MCP_NAME} from global config")

# Create project entry if needed
if 'projects' not in config:
    config['projects'] = {}
if TARGET_PROJECT not in config['projects']:
    config['projects'][TARGET_PROJECT] = {}
if 'mcpServers' not in config['projects'][TARGET_PROJECT]:
    config['projects'][TARGET_PROJECT]['mcpServers'] = {}

# Add to project
config['projects'][TARGET_PROJECT]['mcpServers'][MCP_NAME] = mcp_config
print(f"✓ Added {MCP_NAME} to {TARGET_PROJECT}")

# Write back
with open(config_path, 'w') as f:
    json.dump(config, f, indent=2)

print("\n✅ Done! Restart Claude Code to apply changes.")
EOF
```

### Move from Project-Specific to Global

```bash
python3 << 'EOF'
import json
import os

# Configuration
MCP_NAME = 'custom-mcp'  # Change this to your MCP server name
SOURCE_PROJECT = '/Users/username/path/to/project'  # Change to source project path

# Read config
config_path = os.path.expanduser('~/.claude.json')
with open(config_path, 'r') as f:
    config = json.load(f)

# Get the MCP config from project
mcp_config = None
if 'projects' in config and SOURCE_PROJECT in config['projects']:
    if 'mcpServers' in config['projects'][SOURCE_PROJECT]:
        if MCP_NAME in config['projects'][SOURCE_PROJECT]['mcpServers']:
            mcp_config = config['projects'][SOURCE_PROJECT]['mcpServers'][MCP_NAME]
            print(f"✓ Found {MCP_NAME} in {SOURCE_PROJECT}")
        else:
            print(f"✗ {MCP_NAME} not found in project")
            exit(1)

if not mcp_config:
    print(f"✗ Project or MCP not found")
    exit(1)

# Remove from project
del config['projects'][SOURCE_PROJECT]['mcpServers'][MCP_NAME]
print(f"✓ Removed {MCP_NAME} from project config")

# Add to global
if 'mcpServers' not in config:
    config['mcpServers'] = {}
config['mcpServers'][MCP_NAME] = mcp_config
print(f"✓ Added {MCP_NAME} to global config")

# Write back
with open(config_path, 'w') as f:
    json.dump(config, f, indent=2)

print("\n✅ Done! Restart Claude Code to apply changes.")
EOF
```

### Copy MCP to Multiple Projects

```bash
python3 << 'EOF'
import json
import os

# Configuration
MCP_NAME = 'shared-mcp'
SOURCE_PROJECT = None  # None for global, or project path
TARGET_PROJECTS = [
    '/Users/username/project1',
    '/Users/username/project2',
    '/Users/username/project3'
]

# Read config
config_path = os.path.expanduser('~/.claude.json')
with open(config_path, 'r') as f:
    config = json.load(f)

# Get MCP config
mcp_config = None
if SOURCE_PROJECT is None:
    # Copy from global
    if 'mcpServers' in config and MCP_NAME in config['mcpServers']:
        mcp_config = config['mcpServers'][MCP_NAME]
        print(f"✓ Found {MCP_NAME} in global config")
else:
    # Copy from project
    if 'projects' in config and SOURCE_PROJECT in config['projects']:
        if 'mcpServers' in config['projects'][SOURCE_PROJECT]:
            if MCP_NAME in config['projects'][SOURCE_PROJECT]['mcpServers']:
                mcp_config = config['projects'][SOURCE_PROJECT]['mcpServers'][MCP_NAME]
                print(f"✓ Found {MCP_NAME} in {SOURCE_PROJECT}")

if not mcp_config:
    print(f"✗ {MCP_NAME} not found")
    exit(1)

# Add to all target projects
if 'projects' not in config:
    config['projects'] = {}

for project_path in TARGET_PROJECTS:
    if project_path not in config['projects']:
        config['projects'][project_path] = {}
    if 'mcpServers' not in config['projects'][project_path]:
        config['projects'][project_path]['mcpServers'] = {}

    config['projects'][project_path]['mcpServers'][MCP_NAME] = mcp_config
    print(f"✓ Added {MCP_NAME} to {project_path}")

# Write back
with open(config_path, 'w') as f:
    json.dump(config, f, indent=2)

print("\n✅ Done! Restart Claude Code to apply changes.")
EOF
```

---

## Testing & Verification

### Basic Connection Tests

```bash
# List all MCP servers
claude mcp list

# Test from different directories
cd ~/project1 && claude mcp list
cd ~/project2 && claude mcp list
cd ~ && claude mcp list

# Check MCP server logs
tail -f ~/.claude/logs/claude.log
```

### Database Connection Tests

```bash
# Test direct MySQL connection
mysql -h 127.0.0.1 -P 3306 -u username -p database_name

# Test SSH tunnel connection
mysql -h 127.0.0.1 -P 3308 -u username -p database_name

# Check if port is listening
lsof -i :3306
lsof -i :3308
```

### Advanced Testing

```bash
# Test MCP server directly (for debugging)
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' | node /path/to/mcp-server-mysql-write/dist/index.js

# Check npm package installation
npm list -g @bulgariamitko/mcp-server-mysql-write

# Verify Node.js can find the package
node -e "console.log(require.resolve('@bulgariamitko/mcp-server-mysql-write'))"
```

---

## Command Reference

### Configuration Management

```bash
# Backup config with timestamp
cp ~/.claude.json ~/.claude.json.backup_$(date +%Y%m%d_%H%M%S)

# Restore from backup
cp ~/.claude.json.backup_YYYYMMDD_HHMMSS ~/.claude.json

# Validate JSON syntax
python3 -m json.tool ~/.claude.json > /dev/null && echo "Valid JSON" || echo "Invalid JSON"

# Pretty print config
python3 -m json.tool ~/.claude.json | less

# Edit config
code ~/.claude.json
# or
nano ~/.claude.json
```

### Master Control Script Commands

```bash
# Show all available commands
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh help

# Initialize (start tunnels + menu app) - USE THIS!
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh init

# Check status
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh status

# SSH Tunnel Commands
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh start          # Start all tunnels
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh start nima    # Start specific tunnel
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh stop          # Stop all tunnels
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh stop nima     # Stop specific tunnel
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh restart       # Restart all tunnels

# Menu Bar App Commands
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh menu start    # Start menu app
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh menu stop     # Stop menu app
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh menu restart  # Restart menu app
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh menu status   # Check menu app

# Combined Commands
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh shutdown      # Stop everything
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh reboot        # Restart everything
~/Dropbox/others/mcp-tunnels/mcp-tunnels.sh cleanup       # Clean stuck ports
```

### MCP Server Status

```bash
# List all available MCP servers
claude mcp list

# View MCP server logs
tail -f ~/.claude/logs/claude.log
tail -f ~/.claude/logs/mcp-*.log
```

---

## Troubleshooting

### Problem: Changes don't take effect

**Solution:** Restart Claude Code completely:

```bash
# Kill all Claude processes
pkill -f claude

# Start Claude again
claude
```

### Problem: "Project not found" error

**Solution:** Make sure you're using the exact path:

```bash
cd /your/project
pwd  # Copy this exact output
```

### Problem: MCP shows as "Disconnected"

**Solution:**

1. Verify the MCP configuration is valid JSON
2. Check if the MCP package is installed: `npm list -g @bulgariamitko/mcp-server-mysql-write`
3. Verify paths in configuration match your system
4. Check database is running and accessible
5. Test SSH tunnel is active (if using remote DB)

### Problem: SSH Tunnel not working

**Solution:**

```bash
# Check if tunnel process is running
ps aux | grep ssh | grep 3307  # Replace with your port

# Kill existing tunnels
pkill -f "ssh.*-L.*3307"  # Replace with your port

# Restart tunnel
~/Dropbox/others/mcp-tunnels/manage_ssh_tunnels.sh restart

# Test connection
mysql -h 127.0.0.1 -P 3307 -u username -p
```

### Problem: Accidentally broke the config

**Solution:** Restore from backup:

```bash
cp ~/.claude.json.backup ~/.claude.json
```

Or fix JSON syntax errors:

```bash
python3 -m json.tool ~/.claude.json > ~/.claude.json.fixed
mv ~/.claude.json.fixed ~/.claude.json
```

### Problem: Port already in use

**Solution:**

```bash
# Find what's using the port
lsof -i :3307  # Replace with your port

# Kill the process
kill -9 <PID>  # Use PID from lsof output

# Or use the tunnel management script
~/Dropbox/others/mcp-tunnels/manage_ssh_tunnels.sh restart
```

---

## Configuration Templates

### Template 1: Local MySQL Database

```json
{
  "mcpServers": {
    "local-mysql": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/mcp-server-mysql-write/dist/index.js"],
      "env": {
        "MYSQL_HOST": "127.0.0.1",
        "MYSQL_PORT": "3306",
        "MYSQL_USER": "root",
        "MYSQL_PASS": "password",
        "MYSQL_DB": "my_app_db",
        "ALLOW_INSERT_OPERATION": "true",
        "ALLOW_UPDATE_OPERATION": "true",
        "ALLOW_DELETE_OPERATION": "true",
        "ALLOW_DDL_OPERATION": "true",
        "MYSQL_DISABLE_READ_ONLY_TRANSACTIONS": "true"
      }
    }
  }
}
```

### Template 2: Remote Database via SSH (Read-Only)

```json
{
  "mcpServers": {
    "production-db": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/mcp-server-mysql-write/dist/index.js"],
      "env": {
        "MYSQL_HOST": "127.0.0.1",
        "MYSQL_PORT": "3308",
        "MYSQL_USER": "app_user",
        "MYSQL_PASS": "secure_password",
        "MYSQL_DB": "production_db",
        "ALLOW_INSERT_OPERATION": "false",
        "ALLOW_UPDATE_OPERATION": "false",
        "ALLOW_DELETE_OPERATION": "false",
        "ALLOW_DDL_OPERATION": "false",
        "MYSQL_DISABLE_READ_ONLY_TRANSACTIONS": "true"
      }
    }
  }
}
```

### Template 3: Multiple Project Setup

```json
{
  "projects": {
    "/Users/username/ecommerce-app": {
      "mcpServers": {
        "ecommerce-db": {
          "type": "stdio",
          "command": "node",
          "args": ["/path/to/mcp-server-mysql-write/dist/index.js"],
          "env": {
            "MYSQL_HOST": "127.0.0.1",
            "MYSQL_PORT": "3306",
            "MYSQL_USER": "ecommerce_user",
            "MYSQL_PASS": "ecommerce_pass",
            "MYSQL_DB": "ecommerce_db"
          }
        }
      }
    },
    "/Users/username/blog-app": {
      "mcpServers": {
        "blog-db": {
          "type": "stdio",
          "command": "node",
          "args": ["/path/to/mcp-server-mysql-write/dist/index.js"],
          "env": {
            "MYSQL_HOST": "127.0.0.1",
            "MYSQL_PORT": "3307",
            "MYSQL_USER": "blog_user",
            "MYSQL_PASS": "blog_pass",
            "MYSQL_DB": "blog_db"
          }
        }
      }
    }
  }
}
```

---

## Best Practices

1. **Always backup before editing** - One wrong character can break the entire config
2. **Use exact paths** - Get them with `pwd`, don't type manually
3. **Test after changes** - Use `claude mcp list` in different directories
4. **Restart Claude Code** - Changes don't apply until restart
5. **Keep global minimal** - Only put truly universal tools in global config
6. **Document your setup** - Keep notes on which MCPs go where and why
7. **Use read-only for production** - Set `ALLOW_*_OPERATION` to `false` for prod databases
8. **Secure credentials** - Never commit `~/.claude.json` to version control

---

## File Locations

### Configuration Files
```
~/.claude.json                    # Main Claude Code configuration
~/.claude/logs/claude.log         # Claude Code logs
~/.claude/logs/mcp-*.log          # MCP server specific logs
~/.claude/settings.json           # Claude Code hooks and settings
```

### Package Locations (typical)
```
/Users/username/.nvm/versions/node/v22.11.0/lib/node_modules/
/usr/local/lib/node_modules/
~/.npm-global/lib/node_modules/
```

### Find Your Exact Paths
```bash
# Node path
which node

# npm path
which npm

# npm global packages
npm root -g

# MCP package path
npm list -g @bulgariamitko/mcp-server-mysql-write
```

---

## Port Allocation

Current SSH tunnels in use:
- **3307**: NIMA database
- **3308**: IZDAVAM database
- **3309**: NUFC database
- **3310**: STUDIA database
- **3311**: RELEASE database
- **3312**: KULTURNOMIE database
- **3313**: THEATER_MANAGEMENT database

Next available port: **3314**

---

## Additional Resources

- [Claude Code Documentation](https://docs.claude.com/en/docs/claude-code)
- [Claude Code MCP Documentation](https://docs.anthropic.com/en/docs/claude-code/mcp)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Available MCP Servers](https://github.com/anthropics/anthropic-mcp-servers)
- [MCP MySQL Server Package](https://github.com/bulgariamitko/mcp-server-mysql-write)

---

## Support

If you encounter issues:
1. Check the JSON syntax is valid
2. Verify paths are exact (use `pwd`)
3. Restart Claude Code completely
4. Check MCP package is installed
5. Review Claude Code logs: `~/.claude/logs/claude.log`
6. Test SSH tunnels are active
7. Verify database credentials and connectivity

---

**Author**: @dimitarklaturov
**Repository**: `~/Dropbox/others/mcp-tunnels/`
