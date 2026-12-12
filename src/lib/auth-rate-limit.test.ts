import {
  authCooldownMessage,
  authCooldownRemainingMs,
  authRateLimitUserMessage,
  isAuthRateLimitError,
  markAuthAttempt,
} from '@/lib/auth-rate-limit';

function assertEqual<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    throw new Error(`${label}: esperado ${String(expected)}, obtido ${String(actual)}`);
  }
}

assertEqual(isAuthRateLimitError('rate limit exceeded'), true, 'rate');
assertEqual(isAuthRateLimitError('over_email_send_rate_limit'), true, 'email rate');
assertEqual(isAuthRateLimitError('invalid login'), false, 'not rate');
assertEqual(authRateLimitUserMessage().includes('Muitas'), true, 'msg');

const bucket = `test-${Date.now()}`;
assertEqual(authCooldownRemainingMs(bucket, 1000), 0, 'fresh');
markAuthAttempt(bucket, 1000);
assertEqual(authCooldownRemainingMs(bucket, 1500) > 0, true, 'cooldown active');
assertEqual(authCooldownMessage(1500).includes('2'), true, 'seconds');

console.log('auth-rate-limit-ok');
