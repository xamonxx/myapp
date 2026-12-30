const React = require('react');
const { View } = require('react-native');

function LucideIconMock(props) {
  return React.createElement(View, { accessibilityLabel: 'lucide-icon', ...props });
}

module.exports = {
  __esModule: true,
  default: LucideIconMock,
};
