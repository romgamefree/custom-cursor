import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  hooks: {
    'build:manifestGenerated': (_, manifest) => {
      if (manifest.action) manifest.action.default_title = '__MSG_extensionName__';
      if (manifest.browser_action) manifest.browser_action.default_title = '__MSG_extensionName__';
    },
  },
  manifest: {
    name: '__MSG_extensionName__',
    default_locale: 'en',
    version: '1.0.1',
    description: '__MSG_extensionDescription__',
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