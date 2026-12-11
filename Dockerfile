FROM php:8.4-apache-bookworm

COPY index.php resolver.html resolver.css resolver.js /var/www/html/
COPY apache-lanzou.conf /etc/apache2/sites-available/000-default.conf

RUN chmod 0755 /var/www/html \
    && chmod 0644 /var/www/html/index.php /var/www/html/resolver.html /var/www/html/resolver.css /var/www/html/resolver.js /etc/apache2/sites-available/000-default.conf \
    && php --ri curl >/dev/null \
    && runuser -u www-data -- php -l /var/www/html/index.php \
    && install -d -m 0750 -o www-data -g www-data /var/www/html/cache \
    && apache2ctl configtest
