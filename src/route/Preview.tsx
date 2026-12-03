import React, {useEffect, useRef, useState} from 'react';
import {observer, inject} from 'mobx-react';
import {IMainStore} from '../store';
import {Button, AsideNav, Layout, confirm, toast} from 'amis';
import {RouteComponentProps, matchPath, Switch, Route} from 'react-router';
import {Link} from 'react-router-dom';
import NotFound from './NotFound';
import AMISRenderer from '../component/AMISRenderer';
import AddPageModal from '../component/AddPageModal';

function isActive(link: any, location: any) {
  const ret = matchPath(location?.pathname, {
    path: link ? link.replace(/\?.*$/, '') : '',
    exact: true,
    strict: true
  });

  return !!ret;
}

export default inject('store')(
  observer(function ({
    store,
    location,
    history
  }: {store: IMainStore} & RouteComponentProps) {
    const [previewMode, setPreviewMode] = useState<
      'normal' | 'viewport' | 'fullscreen'
    >('normal');
    const fullscreenRequest = useRef<Promise<void> | null>(null);
    const isGlobalPreview = previewMode !== 'normal';

    useEffect(() => {
      const root = document.documentElement;
      function syncFullscreen() {
        if (!fullscreenRequest.current) {
          return;
        }

        if (document.fullscreenElement === root) {
          setPreviewMode('fullscreen');
        } else if (!document.fullscreenElement) {
          fullscreenRequest.current = null;
          setPreviewMode('normal');
        }
      }

      document.addEventListener('fullscreenchange', syncFullscreen);
      return () => {
        document.removeEventListener('fullscreenchange', syncFullscreen);
        const request = fullscreenRequest.current;
        fullscreenRequest.current = null;
        request
          ?.then(() =>
            document.fullscreenElement === root
              ? document.exitFullscreen()
              : undefined
          )
          .catch(() => {});
      };
    }, []);

    useEffect(() => {
      if (previewMode !== 'viewport') {
        return;
      }

      function handleEscape(event: KeyboardEvent) {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          setPreviewMode('normal');
        }
      }

      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }, [previewMode]);

    function toggleGlobalPreview() {
      if (previewMode === 'fullscreen') {
        document.exitFullscreen().catch(() => {
          toast.error('无法退出全屏，请按 Esc 键');
        });
        return;
      }

      if (previewMode === 'viewport') {
        setPreviewMode('normal');
        return;
      }

      if (fullscreenRequest.current) {
        return;
      }

      if (!document.fullscreenEnabled || document.fullscreenElement) {
        setPreviewMode('viewport');
        return;
      }

      // 对根元素开启全屏，保留挂载在 body 下的 AMIS 弹层。
      const request = document.documentElement.requestFullscreen();
      fullscreenRequest.current = request;
      request.catch(() => {
        if (fullscreenRequest.current === request) {
          fullscreenRequest.current = null;
          setPreviewMode('viewport');
        }
      });
    }

    function renderHeader() {
      const previewLabel = isGlobalPreview ? '退出全局预览' : '全局预览';
      return (
        <>
          <div className={`cxd-Layout-brandBar`}>
            <div className="cxd-Layout-brand text-ellipsis">
              <i className="fa fa-paw"></i>
              <span className="hidden-folded m-l-sm">AMIS 示例</span>
            </div>
          </div>
          <div className={`cxd-Layout-headerBar`}>
            <div className="demo-preview-header-actions hidden-xs p-t-sm ml-auto px-2">
              <Button size="sm" className="m-r-xs" level="success" disabled>
                全部导出
              </Button>
              <Button
                size="sm"
                level="info"
                onClick={() => store.setAddPageIsOpen(true)}
              >
                新增页面
              </Button>
            </div>
          </div>
          <button
            type="button"
            className="demo-preview-fullscreen-button cxd-Button cxd-Button--default cxd-Button--size-sm cxd-Button--iconOnly"
            title={previewLabel}
            aria-label={previewLabel}
            onClick={toggleGlobalPreview}
          >
            <i
              className={isGlobalPreview ? 'fa fa-compress' : 'fa fa-expand'}
              aria-hidden="true"
            />
          </button>
        </>
      );
    }

    function renderAside() {
      const navigations = store.pages.map(item => ({
        label: item.label,
        path: `/${item.path}`,
        icon: item.icon
      }));
      const paths = navigations.map(item => item.path);

      return (
        <AsideNav
          key={store.asideFolded ? 'folded-aside' : 'aside'}
          navigations={[
            {
              label: '导航',
              children: navigations
            }
          ]}
          renderLink={({link, toggleExpand, classnames: cx, depth}: any) => {
            if (link.hidden) {
              return null;
            }

            let children = [];

            if (link.children) {
              children.push(
                <span
                  key="expand-toggle"
                  className={cx('AsideNav-itemArrow')}
                  onClick={e => toggleExpand(link, e)}
                ></span>
              );
            }

            link.badge &&
              children.push(
                <b
                  key="badge"
                  className={cx(
                    `AsideNav-itemBadge`,
                    link.badgeClassName || 'bg-info'
                  )}
                >
                  {link.badge}
                </b>
              );

            if (link.icon) {
              children.push(
                <i key="icon" className={cx(`AsideNav-itemIcon`, link.icon)} />
              );
            } else if (store.asideFolded && depth === 1) {
              children.push(
                <i
                  key="icon"
                  className={cx(
                    `AsideNav-itemIcon`,
                    link.children ? 'fa fa-folder' : 'fa fa-info'
                  )}
                />
              );
            }

            link.active ||
              children.push(
                <i
                  key="delete"
                  data-tooltip="删除"
                  data-position="bottom"
                  className={'navbtn fa fa-times'}
                  onClick={(e: React.MouseEvent) => {
                    e.preventDefault();
                    confirm('确认要删除').then(confirmed => {
                      confirmed && store.removePageAt(paths.indexOf(link.path));
                    });
                  }}
                />
              );

            children.push(
              <i
                key="edit"
                data-tooltip="编辑"
                data-position="bottom"
                className={'navbtn fa fa-pencil'}
                onClick={(e: React.MouseEvent) => {
                  e.preventDefault();
                  history.push(`/edit/${paths.indexOf(link.path)}`);
                }}
              />
            );

            children.push(
              <span key="label" className={cx('AsideNav-itemLabel')}>
                {link.label}
              </span>
            );

            return link.path ? (
              link.active ? (
                <a>{children}</a>
              ) : (
                <Link to={link.path[0] === '/' ? link.path : `${link.path}`}>
                  {children}
                </Link>
              )
            ) : (
              <a
                onClick={
                  link.onClick
                    ? link.onClick
                    : link.children
                    ? () => toggleExpand(link)
                    : undefined
                }
              >
                {children}
              </a>
            );
          }}
          isActive={(link: any) =>
            isActive(
              link.path && link.path[0] === '/' ? link.path : `${link.path}`,
              location
            )
          }
        />
      );
    }

    function handleConfirm(value: {label: string; icon: string; path: string}) {
      store.addPage({
        ...value,
        schema: {
          type: 'page',
          title: value.label,
          body: '这是你刚刚新增的页面。'
        }
      });
      store.setAddPageIsOpen(false);
    }

    return (
      <Layout
        className={isGlobalPreview ? 'demo-preview--fullscreen' : undefined}
        aside={renderAside()}
        header={renderHeader()}
        folded={store.asideFolded}
        offScreen={!isGlobalPreview && store.offScreen}
      >
        <Switch>
          {store.pages.map((item: any) => (
            <Route
              key={item.id}
              path={`/${item.path}`}
              render={() => <AMISRenderer schema={item.schema} />}
            />
          ))}
          <Route component={NotFound} />
        </Switch>
        <AddPageModal
          show={store.addPageIsOpen}
          onClose={() => store.setAddPageIsOpen(false)}
          onConfirm={handleConfirm}
          pages={store.pages.concat()}
        />
      </Layout>
    );
  })
);
