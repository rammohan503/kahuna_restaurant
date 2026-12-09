// Everything the Manage screens need to know about each thing an admin can edit.
// field.type: text | number | password | select | switch.  optionsFrom: another entity key, or `options` for fixed lists.
export const ENTITIES = {
  blocks: {
    title: 'Blocks', singular: 'block', icon: 'grid-outline', hint: 'Dining areas such as Block A',
    path: '/admin/blocks', label: (r) => r.name, sub: (r) => `${r.table_count} tables`,
    fields: [{ key: 'name', label: 'Block name', type: 'text' }, { key: 'active', label: 'In use', type: 'switch', def: true }],
  },
  tables: {
    title: 'Tables', singular: 'table', icon: 'albums-outline', hint: 'Tables and seats in each block',
    path: '/admin/tables', label: (r) => `Table ${r.number}`, sub: (r) => `${r.block_name} · seats ${r.capacity}`,
    fields: [
      { key: 'block_id', label: 'Block', type: 'select', optionsFrom: 'blocks' },
      { key: 'number', label: 'Table number', type: 'text', placeholder: 'e.g. A11' },
      { key: 'capacity', label: 'Seats', type: 'number', def: 4 },
      { key: 'active', label: 'In use', type: 'switch', def: true },
    ],
  },
  kitchens: {
    title: 'Kitchens', singular: 'kitchen', icon: 'flame-outline', hint: 'Where each dish is cooked',
    path: '/admin/kitchens', label: (r) => r.name, sub: () => '',
    fields: [{ key: 'name', label: 'Kitchen name', type: 'text' }, { key: 'active', label: 'In use', type: 'switch', def: true }],
  },
  categories: {
    title: 'Categories', singular: 'category', icon: 'pricetags-outline', hint: 'Menu sections',
    path: '/admin/categories', label: (r) => r.name, sub: (r) => `Order ${r.sort_order}`,
    fields: [{ key: 'name', label: 'Category name', type: 'text' }, { key: 'sort_order', label: 'Display order', type: 'number', def: 0 }, { key: 'active', label: 'In use', type: 'switch', def: true }],
  },
  items: {
    title: 'Menu items', singular: 'dish', icon: 'restaurant-outline', hint: 'Dishes, prices and which kitchen cooks them',
    path: '/admin/items', label: (r) => r.name, sub: (r) => `₹${r.price} · ${r.kitchen_name}${r.available ? '' : ' · Out of stock'}`,
    fields: [
      { key: 'name', label: 'Dish name', type: 'text' },
      { key: 'price', label: 'Price (₹)', type: 'number' },
      { key: 'category_id', label: 'Category', type: 'select', optionsFrom: 'categories' },
      { key: 'kitchen_id', label: 'Cooked in', type: 'select', optionsFrom: 'kitchens' },
      { key: 'gst_rate', label: 'GST % for this dish', type: 'number', optional: true, placeholder: 'Leave blank to use the default rate' },
      { key: 'is_veg', label: 'Vegetarian', type: 'switch', def: true },
      { key: 'available', label: 'Available now', type: 'switch', def: true },
      { key: 'active', label: 'On the menu', type: 'switch', def: true },
    ],
  },
  users: {
    title: 'Staff', singular: 'staff member', icon: 'people-outline', hint: 'Waiters, cooks and admins',
    path: '/admin/users', label: (r) => r.name, sub: (r) => `@${r.username} · ${r.role}${r.kitchen_name ? ` · ${r.kitchen_name}` : ''}`,
    fields: [
      { key: 'name', label: 'Full name', type: 'text' },
      { key: 'username', label: 'Username', type: 'text', placeholder: 'e.g. ravi' },
      { key: 'password', label: 'Password', type: 'password', onlyHint: 'Leave blank to keep the current password' },
      { key: 'role', label: 'Role', type: 'select', options: [{ key: 'waiter', label: 'Waiter' }, { key: 'cook', label: 'Kitchen cook' }, { key: 'admin', label: 'Admin' }] },
      { key: 'kitchen_id', label: 'Kitchen', type: 'select', optionsFrom: 'kitchens', showIf: (f) => f.role === 'cook' },
      { key: 'active', label: 'Can sign in', type: 'switch', def: true },
    ],
  },
};
export const ENTITY_ORDER = ['items', 'categories', 'kitchens', 'blocks', 'tables', 'users'];
