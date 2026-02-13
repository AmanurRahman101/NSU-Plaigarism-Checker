#!/usr/bin/env python3
"""
Auto-update PROGRESS.md with commit history
Run this script before pushing to GitHub to update the progress file
"""

import subprocess
from datetime import datetime

def get_git_log():
    """Get git log in a structured format"""
    cmd = [
        'git', 'log',
        '--pretty=format:%H|%h|%an|%ae|%ad|%s',
        '--date=format:%Y-%m-%d %H:%M:%S',
        '--reverse'
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print("Error getting git log")
        return []
    
    commits = []
    for line in result.stdout.strip().split('\n'):
        if not line:
            continue
        parts = line.split('|')
        if len(parts) == 6:
            full_hash, short_hash, author, email, date, message = parts
            
            # Get files changed in this commit
            files_cmd = ['git', 'diff-tree', '--no-commit-id', '--name-only', '-r', full_hash]
            files_result = subprocess.run(files_cmd, capture_output=True, text=True)
            files_changed = files_result.stdout.strip().replace('\n', ', ')
            
            commits.append({
                'hash': short_hash,
                'author': author,
                'date': date,
                'message': message,
                'files': files_changed
            })
    
    return commits

def update_progress_md():
    """Update PROGRESS.md with all commits"""
    commits = get_git_log()
    
    content = """# Project Progress

## Development Timeline

This file automatically tracks changes and progress made to the NSU Plagiarism Checker project.

**Last Updated:** {current_time}

---

""".format(current_time=datetime.now().strftime('%Y-%m-%d %H:%M:%S'))
    
    for commit in commits:
        content += f"""### Commit: {commit['hash']}
**Date:** {commit['date']}
**Author:** {commit['author']}
**Message:** {commit['message']}
**Files Changed:** {commit['files']}

---

"""
    
    with open('PROGRESS.md', 'w', encoding='utf-8') as f:
        f.write(content)
    
    print(f"✓ PROGRESS.md updated with {len(commits)} commits")

if __name__ == '__main__':
    update_progress_md()
