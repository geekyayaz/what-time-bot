#!/usr/bin/env python3
"""Register a deployed webhook. Credentials are prompted without echo or storage."""
import getpass,json,re,sys,urllib.request,urllib.error
from urllib.parse import urlparse

def main():
    print('Time for Bozos: Telegram setup (credentials are not saved)')
    origin=input('Deployed HTTPS site URL: ').strip().rstrip('/')
    parsed=urlparse(origin)
    if parsed.scheme!='https' or not parsed.netloc or parsed.username or parsed.query or parsed.fragment or parsed.path not in ('','/'):
        raise ValueError('Enter just the HTTPS site origin, such as https://your-site.netlify.app')
    token=getpass.getpass('Bot token from BotFather (hidden): ').strip()
    if not re.fullmatch(r'\d+:[A-Za-z0-9_-]+',token):raise ValueError('Invalid bot token format.')
    secret=getpass.getpass('Same TELEGRAM_WEBHOOK_SECRET saved in Netlify (hidden): ').strip()
    if not re.fullmatch(r'[A-Za-z0-9_-]{32,256}',secret):raise ValueError('Use a 32-256 character secret containing only letters, digits, _ or -.')
    def call(method,data):
        request=urllib.request.Request('https://api.telegram.org/bot'+token+'/'+method,data=json.dumps(data).encode(),headers={'Content-Type':'application/json'},method='POST')
        try:
            with urllib.request.urlopen(request,timeout=30) as response: result=json.load(response)
        except urllib.error.HTTPError:
            raise RuntimeError('Telegram rejected '+method+'. Check the token and setup values.') from None
        except urllib.error.URLError:
            raise RuntimeError('Could not reach Telegram. Check your internet connection.') from None
        if not result.get('ok'):raise RuntimeError('Telegram rejected '+method+'.')
        return result['result']
    me=call('getMe',{})
    call('setMyCommands',{'commands':[{'command':'start','description':'How to use local timestamps'},{'command':'time','description':'Create a local timestamp'},{'command':'now','description':'Share the current moment'},{'command':'help','description':'Examples and timezone help'}]})
    call('setWebhook',{'url':origin+'/.netlify/functions/telegram','secret_token':secret,'allowed_updates':['message','inline_query']})
    info=call('getWebhookInfo',{})
    if info.get('url')!=origin+'/.netlify/functions/telegram':raise RuntimeError('Webhook verification failed.')
    print('Webhook registered for @'+me['username'])
    print('In @BotFather use /setinline, choose your bot, and enter: tomorrow 6:30 PM IST')
    print('Then try @'+me['username']+' tomorrow 6:30 PM IST in a chat.')
    print('Registration is verified; send a test message to confirm end-to-end delivery.')

if __name__=='__main__':
    try:main()
    except (ValueError,RuntimeError) as error:print(str(error),file=sys.stderr);sys.exit(1)
    except KeyboardInterrupt:print('\nSetup cancelled.',file=sys.stderr);sys.exit(1)
