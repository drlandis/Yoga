import { Redirect } from 'expo-router';

/** Any unknown address (for example when the web build is hosted under a sub-path) goes home. */
export default function Unmatched() {
  return <Redirect href="/" />;
}
