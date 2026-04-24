FROM php:8.3-apache

# Install SQLite dev libs
RUN apt-get update && apt-get install -y \
    libsqlite3-dev \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

# Enable SQLite + common PDO drivers
RUN docker-php-ext-install pdo pdo_sqlite

# Apache config: allow .htaccess if you add one later
RUN a2enmod rewrite

WORKDIR /var/www/html

# Copy the app into Apache docroot
COPY . /var/www/html

# Startup permission fix for bind-mounted /data
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

# Ensure writable data dir for SQLite
RUN mkdir -p /var/www/html/data \
  && chown -R www-data:www-data /var/www/html/data

EXPOSE 80

