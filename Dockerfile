FROM php:8.4-apache-bookworm

COPY index.php resolver.html resolver.css resolver.js /var/www/html/
COPY apache-lanzou.conf /etc/apache2/sites-available/000-default.conf

RUN php --ri curl >/dev/null \
    && php -l /var/www/html/index.php \
    && install -d -m 0750 -o www-data -g www-data /var/www/html/cache \
    && apache2ctl configtest
