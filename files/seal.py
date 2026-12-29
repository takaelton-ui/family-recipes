# Locks files for the Files page of the family home page. This folder is public, so only locked files go in.
# Use: python3 files/seal.py "Kitchen order.xlsx" ...  It writes <random>.bin here and prints path and key as JSON.
# The key goes in public.house_files (SQL Editor), never in this folder. Needs: pip install cryptography
import base64, json, os, secrets, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
here, out = os.path.dirname(os.path.abspath(__file__)), []
for f in sys.argv[1:]:
    data, key, iv, name = open(f, 'rb').read(), AESGCM.generate_key(256), os.urandom(12), secrets.token_hex(12) + '.bin'
    open(os.path.join(here, name), 'wb').write(iv + AESGCM(key).encrypt(iv, data, None))
    out.append({'name': os.path.basename(f), 'path': name, 'key': base64.b64encode(key).decode(), 'size': len(data)})
print(json.dumps(out, indent=1))
