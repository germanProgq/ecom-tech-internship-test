# Запуск Docker
docker build -t logstats .

# Генерация логов для тестов
npm run genlog -- sample.log 100000 0.1 1000

# Запуск кода 
docker run --rm -v "$PWD":/data logstats /data/sample.log
#
cat sample.log | docker run --rm -i logstats -
