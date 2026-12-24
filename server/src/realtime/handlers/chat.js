// chat:* and voice:* events. The socket's uid speaks; the server works out who hears it.
export const chatSend = ({ uid, data, chat }) => chat.send(uid, data);
export const voiceSet = ({ uid, data, chat }) => chat.setVoice(uid, data);
export const voiceSignal = ({ uid, data, chat }) => chat.signal(uid, data);
