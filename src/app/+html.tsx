import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { recoveryBootstrapScript } from '@/lib/auth-recovery';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <script
          dangerouslySetInnerHTML={{
            __html: recoveryBootstrapScript(),
          }}
        />
        <style
          dangerouslySetInnerHTML={{
            __html: 'html, body, #root { height: 100%; background-color: #000000; }',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
