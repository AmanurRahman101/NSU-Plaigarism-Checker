
with open('core/ithenticate.py', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if 'text_clean = text_lower.strip(string.punctuation)' in line:
        lines[i+2] = '        return False\n'
        break

with open('core/ithenticate.py', 'w', encoding='utf-8') as f:
    f.writelines(lines)

