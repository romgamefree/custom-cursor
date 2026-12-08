import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Custom Cursor',
    version: '1.0.1',
    description: 'Choose a custom cursor or create one from your own pictures.',
    action: { default_title: 'Custom Cursor' },
    permissions: ['storage', 'alarms', 'scripting'],
    host_permissions: ['<all_urls>'],
    externally_connectable: {
      matches: [
        'http://localhost/*',
        'http://127.0.0.1/*',
        'https://custom-cursor-4tf.pages.dev/*',
      ],
    },
    web_accessible_resources: [{ resources: ['libs/*'], matches: ['<all_urls>'] }],
  },
});