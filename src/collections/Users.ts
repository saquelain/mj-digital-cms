import { APIError, type CollectionConfig } from 'payload';

// Payload's own auth-enabled collection for CMS editors — intentionally
// separate from mj-digital-backend's User model (JWT/bcrypt, admin site).
// Do not attempt to merge these; see CLAUDE.md "Auth" section.
export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
    group: 'Content',
  },
  access: {
    // Only logged-in CMS users can view the user list; nobody can self-register.
    read: ({ req: { user } }) => Boolean(user),
    create: ({ req: { user } }) => user?.role === 'admin',
    // Editors may update their own author profile (including avatar), while
    // admins can still manage every user.
    update: ({ req: { user } }) => {
      if (user?.role === 'admin') return true;
      if (!user) return false;
      return { id: { equals: user.id } };
    },
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    // Self-service profile edits must never change an account's login email.
    // Enforce this at the collection hook so it also covers REST/API updates.
    beforeChange: [({ data, operation, originalDoc, req }) => {
      if (operation !== 'update' || req.user?.role === 'admin' || typeof data.email !== 'string') {
        return data;
      }

      const nextEmail = data.email.trim().toLowerCase();
      const currentEmail = typeof originalDoc?.email === 'string'
        ? originalDoc.email.trim().toLowerCase()
        : '';

      if (nextEmail !== currentEmail) {
        throw new APIError('Only an admin can change a user email.', 403);
      }

      return data;
    }],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'editor',
      // A self-editing editor must not be able to promote their own account.
      access: {
        update: ({ req: { user } }) => user?.role === 'admin',
      },
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Editor', value: 'editor' },
      ],
    },
    {
      type: 'collapsible',
      label: 'Blog Author Profile',
      admin: {
        description:
          'Shown on the public "Written by" section of any post this user is set as author on — filled in once per person, not per post.',
      },
      fields: [
        {
          name: 'jobTitle',
          type: 'text',
          admin: { description: 'e.g. "Content Strategist at MJ Digital Services"' },
        },
        {
          name: 'bio',
          type: 'textarea',
        },
        {
          name: 'linkedinUrl',
          type: 'text',
          admin: { description: 'Full profile URL, e.g. https://linkedin.com/in/...' },
        },
        {
          name: 'avatar',
          type: 'upload',
          relationTo: 'media',
        },
      ],
    },
  ],
};
